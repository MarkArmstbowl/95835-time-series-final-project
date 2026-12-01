import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { csvParse } from 'd3-dsv';

export const regions = ['downtown', 'strip', 'overall'];
const metrics = ['occupancy', 'adr'];
export const files = {
  candidates: 'outputs/forecasts/candidate_forecasts.csv',
  final: 'outputs/forecasts/final_forecasts.csv',
  accuracy: 'outputs/evaluation/app_accuracy.csv',
  history: 'data/processed/monthly_targets.csv',
  backtests: 'outputs/evaluation/backtest_predictions.csv',
};

function requireValue(ok, message) {
  if (!ok) throw new Error('PeakPlan data: ' + message);
}
function number(row, field, min = -Infinity, max = Infinity) {
  const raw = row[field]?.trim();
  const n = Number(raw);
  requireValue(
    raw && Number.isFinite(n) && n >= min && n <= max,
    'invalid ' + field + ' for ' + row.region + '/' + row.metric,
  );
  return n;
}
function dateKey(raw) {
  requireValue(/^\d{4}-(0[1-9]|1[0-2])-01$/.test(raw), 'expected a month-start date, got ' + raw);
  return raw.slice(0, 7);
}
function ordinal(ym) {
  const [year, month] = ym.split('-').map(Number);
  return year * 12 + month - 1;
}
function unique(values, message) {
  const items = new Set(values);
  requireValue(items.size === 1, message);
  return [...items][0];
}
function identity(row) {
  requireValue(
    regions.includes(row.region) && metrics.includes(row.metric),
    'unexpected market or target',
  );
  requireValue(
    row.model?.trim() && row.training_window?.trim(),
    'missing model or training window',
  );
}
function forecastValues(row, origin) {
  identity(row);
  const occupancy = row.metric === 'occupancy';
  requireValue(row.unit === (occupancy ? 'fraction' : 'USD'), 'unexpected forecast unit');
  const max = occupancy ? 1 : Infinity;
  const value = number(row, 'forecast', 0, max);
  const lower = number(row, 'lower', 0, value);
  const upper = number(row, 'upper', value, max);
  const month = dateKey(row.month);
  const horizon = number(row, 'horizon', 1, 12);
  requireValue(horizon === ordinal(month) - ordinal(origin), 'horizon and forecast month disagree');
  const level = number(row, 'interval_level', 0, 1);
  requireValue(level > 0 && level < 1, 'invalid interval level');
  return { value, lower, upper, level };
}
function readForecast(row, origin) {
  const values = forecastValues(row, origin);
  if (row.metric === 'occupancy')
    requireValue(
      ['busy', 'normal', 'slow'].includes(row.demand_band),
      'unrecognized occupancy band',
    );
  return {
    ...values,
    lastYear: number(row, 'last_year_actual', 0, row.metric === 'occupancy' ? 1 : Infinity),
    model: row.model,
    window: row.training_window,
  };
}

function buildMarket(rows, origin, region) {
  const local = rows.filter((row) => row.region === region);
  requireValue(local.length === 24, region + ' needs 12 months for both targets');
  const byMonth = new Map();
  for (const row of local) {
    const forecast = readForecast(row, origin);
    const key = dateKey(row.month);
    const month = byMonth.get(key) ?? { month: key };
    requireValue(!month[row.metric], 'duplicate ' + region + '/' + row.metric + '/' + key);
    month[row.metric] = forecast;
    if (row.metric === 'occupancy') month.band = row.demand_band;
    byMonth.set(key, month);
  }
  const months = [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
  requireValue(
    months.length === 12 && months.every((m) => m.occupancy && m.adr),
    'missing paired months in ' + region,
  );
  for (const metric of metrics)
    unique(
      months.map((m) => JSON.stringify([m[metric].model, m[metric].window, m[metric].level])),
      'mixed forecast series in ' + region,
    );
  return months;
}
function readScores(rows, markets, origin) {
  requireValue(rows.length === 6, 'expected six evaluation rows');
  const grouped = Object.fromEntries(regions.map((region) => [region, {}]));
  for (const row of rows) {
    identity(row);
    const target = markets[row.region][0][row.metric];
    const group = grouped[row.region];
    requireValue(!group[row.metric], 'duplicate accuracy row');
    requireValue(
      row.model === target.model && row.training_window === target.window,
      'forecast and evaluation selections disagree',
    );
    requireValue(
      row.error_unit === (row.metric === 'adr' ? 'USD' : 'percentage_points'),
      'unexpected error unit',
    );
    requireValue(
      number(row, 'interval_level') === target.level,
      'evaluation interval level differs',
    );
    const start = dateKey(row.test_start);
    const end = dateKey(row.test_end);
    requireValue(start <= end && end <= origin, 'invalid backtest period');
    const origins = number(row, 'n_origins', 1);
    const count = number(row, 'n_forecasts', 1);
    requireValue(Number.isInteger(origins) && Number.isInteger(count), 'invalid evaluation counts');
    group[row.metric] = {
      mae: number(row, 'mae', 0),
      baseline: number(row, 'baseline_mae', 0),
      coverage: number(row, 'coverage_pct', 0, 100),
      origins,
      count,
      start,
      end,
    };
  }
  return grouped;
}

function readHistory(rows, cutoff) {
  const history = Object.fromEntries(regions.map((region) => [region, []]));
  if (rows === null) return history;
  for (const row of rows) {
    requireValue(regions.includes(row.region), 'unknown observation market');
    const month = dateKey(row.month);
    if (month > cutoff) continue;
    history[row.region].push({
      month,
      occupancy: number(row, 'occupancy', 0, 1),
      adr: number(row, 'adr', 0),
    });
  }
  for (const region of regions) {
    const points = history[region].sort((a, b) => a.month.localeCompare(b.month));
    requireValue(
      points.at(-1)?.month === cutoff,
      'missing forecast cutoff in ' + region + ' history',
    );
    for (let i = 1; i < points.length; i++) {
      requireValue(
        ordinal(points[i].month) - ordinal(points[i - 1].month) === 1,
        'duplicate or missing observed month in ' + region,
      );
    }
  }
  return history;
}

function seriesKey(region, metric, model, window) {
  return JSON.stringify([region, metric, model, window]);
}

function indexBacktests(rows, cutoff, history) {
  const observations = Object.fromEntries(
    regions.map((region) => [
      region,
      new Map(history[region].map((point) => [ordinal(point.month), point])),
    ]),
  );
  // Origins stay in the key because adjacent 12-month test windows overlap.
  const series = new Map();
  for (const row of rows) {
    const origin = dateKey(row.origin);
    const month = dateKey(row.month);
    const { value, lower, upper, level } = forecastValues(row, origin);
    requireValue(month <= cutoff && dateKey(row.train_start) <= origin, 'invalid backtest dates');
    const actual = number(row, 'actual', 0, row.metric === 'occupancy' ? 1 : Infinity);
    const observed = observations[row.region];
    if (observed.size) {
      requireValue(
        observed.get(ordinal(month))?.[row.metric] === actual,
        'backtest actual disagrees with market history',
      );
      if (row.model === 'seasonal_naive') {
        requireValue(
          observed.get(ordinal(month) - 12)?.[row.metric] === value,
          'same-month-last-year benchmark disagrees with market history',
        );
      }
    }
    const key = seriesKey(row.region, row.metric, row.model, row.training_window);
    if (!series.has(key)) series.set(key, new Map());
    const run = series.get(key);
    const stamp = origin + '/' + month;
    requireValue(!run.has(stamp), 'duplicate backtest forecast at ' + stamp);
    run.set(stamp, { origin, month, actual, value, lower, upper, level });
  }
  return series;
}

function readBacktests(rows, markets, cutoff, history, scores) {
  const series = indexBacktests(rows, cutoff, history);
  const grouped = Object.fromEntries(regions.map((region) => [region, {}]));
  for (const region of regions) {
    for (const metric of metrics) {
      const target = markets[region][0][metric];
      const selected = series.get(seriesKey(region, metric, target.model, target.window));
      const benchmark =
        series.get(seriesKey(region, metric, 'seasonal_naive', target.window)) ??
        series.get(seriesKey(region, metric, 'seasonal_naive', 'all_history'));
      requireValue(
        selected?.size && benchmark?.size,
        'missing selected or benchmark backtest series',
      );
      const byOrigin = new Map();
      for (const [stamp, point] of selected) {
        const { origin, month, actual, value, lower, upper, level } = point;
        const reference = benchmark.get(stamp);
        requireValue(reference?.actual === actual, 'missing or mismatched benchmark at ' + stamp);
        requireValue(
          level === target.level,
          'backtest and final forecast interval levels disagree',
        );
        if (!byOrigin.has(origin)) byOrigin.set(origin, []);
        byOrigin
          .get(origin)
          .push({ month, actual, value, lower, upper, baseline: reference.value });
      }
      const folds = [...byOrigin.keys()].sort().map((origin) => {
        const points = byOrigin.get(origin).sort((a, b) => a.month.localeCompare(b.month));
        requireValue(points.length === markets[region].length, 'incomplete backtest at ' + origin);
        return { origin, points };
      });
      requireValue(selected.size === benchmark.size, 'incomplete backtest coverage across cutoffs');
      const score = scores?.[region][metric];
      if (score) {
        requireValue(
          folds.length === score.origins &&
            selected.size === score.count &&
            folds[0].points[0].month === score.start &&
            folds.at(-1).points.at(-1).month === score.end,
          'backtest periods disagree with accuracy summary',
        );
      }
      grouped[region][metric] = folds;
    }
  }
  return grouped;
}

export function loadMarketData(root) {
  const read = (key) =>
    csvParse(readFileSync(resolve(root, files[key]), 'utf8').replace(/^\uFEFF/, ''));
  const final = existsSync(resolve(root, files.final));
  // A fixed classroom model makes the preview reproducible before historical selection.
  const rows = final
    ? read('final')
    : read('candidates').filter(
        (row) => row.model === 'ets_seasonal' && row.training_window === 'since_2022',
      );
  requireValue(rows.length === 72, 'expected 72 forecast rows for the three markets');
  const origin = unique(
    rows.map((row) => dateKey(row.origin)),
    'forecast rows must share a cutoff',
  );
  const markets = Object.fromEntries(
    regions.map((region) => [region, buildMarket(rows, origin, region)]),
  );
  // Only attach scores to the selected models for which they were measured.
  const accuracy =
    final && existsSync(resolve(root, files.accuracy))
      ? readScores(read('accuracy'), markets, origin)
      : null;
  const history = readHistory(
    existsSync(resolve(root, files.history)) ? read('history') : null,
    origin,
  );
  const backtests =
    final && existsSync(resolve(root, files.backtests))
      ? readBacktests(read('backtests'), markets, origin, history, accuracy)
      : null;
  return { final, origin, markets, accuracy, history, backtests };
}
