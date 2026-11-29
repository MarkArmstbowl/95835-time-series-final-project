import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { csvParse } from 'd3-dsv';

export const regions = ['downtown', 'strip', 'overall'];
const metrics = ['occupancy', 'adr'];
export const files = {
  candidates: 'outputs/forecasts/candidate_forecasts.csv',
  final: 'outputs/forecasts/final_forecasts.csv',
  accuracy: 'outputs/evaluation/app_accuracy.csv',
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
function readForecast(row, origin) {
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
  if (occupancy)
    requireValue(
      ['busy', 'normal', 'slow'].includes(row.demand_band),
      'unrecognized occupancy band',
    );
  return {
    value,
    lower,
    upper,
    level,
    lastYear: number(row, 'last_year_actual', 0, max),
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
  return { final, origin, markets, accuracy };
}
