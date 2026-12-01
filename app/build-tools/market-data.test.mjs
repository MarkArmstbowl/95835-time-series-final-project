import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { csvFormat, csvParse } from 'd3-dsv';
import { files, loadMarketData, regions } from './market-data.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const candidates = readFileSync(join(root, files.candidates), 'utf8');
const previewRows = csvParse(candidates).filter(
  (r) => r.model === 'ets_seasonal' && r.training_window === 'since_2022',
);

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'peakplan-data-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const save = (key, rows) => {
    const path = join(dir, files[key]);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, Array.isArray(rows) ? csvFormat(rows) : rows);
  };
  save('candidates', candidates);
  return { save, read: () => loadMarketData(dir) };
}
function scoresFor(rows) {
  // These values exist only in a temporary fixture for exercising the Part 3 schema.
  return rows
    .filter((r) => r.horizon === '1')
    .map((r) => ({
      region: r.region,
      metric: r.metric,
      model: r.model,
      training_window: r.training_window,
      error_unit: r.metric === 'adr' ? 'USD' : 'percentage_points',
      mae: 3,
      baseline_mae: 4,
      interval_level: r.interval_level,
      coverage_pct: 75,
      n_origins: 4,
      n_forecasts: 48,
      test_start: '2025-01-01',
      test_end: r.origin,
    }));
}
test('preview preserves every exported month, unit, band, and prior-year actual', (t) => {
  const f = fixture(t);
  const data = f.read();
  assert.equal(data.final, false);
  assert.equal(data.accuracy, null);
  assert.equal(data.backtests, null);
  assert.deepEqual(data.history.downtown, []);
  for (const r of previewRows) {
    const m = data.markets[r.region][Number(r.horizon) - 1];
    assert.equal(m.month, r.month.slice(0, 7));
    assert.equal(m[r.metric].value, Number(r.forecast));
    assert.equal(m[r.metric].lower, Number(r.lower));
    assert.equal(m[r.metric].upper, Number(r.upper));
    assert.equal(m[r.metric].lastYear, Number(r.last_year_actual));
    if (r.metric === 'occupancy') assert.equal(m.band, r.demand_band);
  }
});
test('final forecast and matching scores can arrive independently', (t) => {
  const f = fixture(t);
  const selected = csvParse(candidates).filter(
    (r) => r.model === 'sarima' && r.training_window === 'all_history',
  );
  f.save('accuracy', scoresFor(selected));
  assert.equal(f.read().accuracy, null);
  f.save('final', selected);
  const data = f.read();
  assert.equal(data.final, true);
  for (const region of regions) {
    assert.equal(data.markets[region][0].adr.model, 'sarima');
    assert.equal(data.accuracy[region].adr.mae, 3);
  }
});
test('incomplete, duplicate, or mismatched final exports fail visibly', (t) => {
  const f = fixture(t);
  f.save('final', previewRows.slice(1));
  assert.throws(f.read, /72 forecast/);
  f.save('final', [...previewRows.slice(0, -1), previewRows.at(-2)]);
  assert.throws(f.read, /duplicate/);
  f.save('final', previewRows);
  assert.equal(f.read().accuracy, null);
  const scores = scoresFor(previewRows);
  scores[0].model = 'wrong';
  f.save('accuracy', scores);
  assert.throws(f.read, /selections disagree/);
});

test('checked-in history and selected backtests reproduce the six published scores', () => {
  const data = loadMarketData(root);
  const src = csvParse(readFileSync(join(root, files.history), 'utf8'));
  assert.ok(data.final && data.accuracy && data.backtests);
  for (const region of regions) {
    const observations = data.history[region];
    const source = src.filter((r) => r.region === region && r.month.slice(0, 7) <= data.origin);
    assert.deepEqual(
      observations,
      source
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((r) => ({
          month: r.month.slice(0, 7),
          occupancy: Number(r.occupancy),
          adr: Number(r.adr),
        })),
    );
    for (const metric of ['occupancy', 'adr']) {
      const folds = data.backtests[region][metric];
      const score = data.accuracy[region][metric];
      assert.equal(folds.length, score.origins);
      const errors = { selected: 0, baseline: 0, covered: 0, count: 0 };
      for (const fold of folds) {
        assert.equal(fold.points.length, 12);
        for (const [index, point] of fold.points.entries()) {
          const expectedMonth = new Date(fold.origin + '-01T00:00:00Z');
          expectedMonth.setUTCMonth(expectedMonth.getUTCMonth() + index + 1);
          assert.equal(point.month, expectedMonth.toISOString().slice(0, 7));
          assert.equal(point.actual, observations.find((p) => p.month === point.month)[metric]);
          expectedMonth.setUTCFullYear(expectedMonth.getUTCFullYear() - 1);
          const prior = observations.find(
            (p) => p.month === expectedMonth.toISOString().slice(0, 7),
          );
          assert.equal(point.baseline, prior[metric]);
          errors.selected += Math.abs(point.value - point.actual);
          errors.baseline += Math.abs(point.baseline - point.actual);
          errors.covered += Number(point.lower <= point.actual && point.actual <= point.upper);
          errors.count++;
        }
      }
      const unit = metric === 'occupancy' ? 100 : 1;
      assert.equal(errors.count, score.count);
      assert.ok(Math.abs((unit * errors.selected) / errors.count - score.mae) < 1e-8);
      assert.ok(Math.abs((unit * errors.baseline) / errors.count - score.baseline) < 1e-8);
      assert.ok(Math.abs((100 * errors.covered) / errors.count - score.coverage) < 1e-8);
    }
  }
});

test('history is sorted, stops at the forecast cutoff and rejects gaps or duplicates', (t) => {
  const f = fixture(t);
  const history = csvParse(readFileSync(join(root, files.history), 'utf8'));
  const future = { ...history.at(-1), month: '2099-01-01' };
  f.save('history', [future, ...history.toReversed()]);
  const data = f.read();
  assert.equal(data.history.downtown.at(-1).month, data.origin);
  assert.match(data.history.downtown[0].month, /^\d{4}-\d{2}$/);
  f.save('history', [...history, history[0]]);
  assert.throws(f.read, /duplicate or missing observed month/);
  f.save(
    'history',
    history.filter((_, i) => i !== 2),
  );
  assert.throws(f.read, /duplicate or missing observed month/);
});

test('an incomplete, duplicate or misaligned backtest never appears in the interface', (t) => {
  const f = fixture(t);
  const selected = csvParse(readFileSync(join(root, files.final), 'utf8'));
  const predictions = csvParse(readFileSync(join(root, files.backtests), 'utf8'));
  f.save('final', selected);
  f.save('history', readFileSync(join(root, files.history), 'utf8'));
  const chosen = selected.find((r) => r.model !== 'seasonal_naive');
  const sample = predictions.findIndex((r) =>
    ['region', 'metric', 'model', 'training_window'].every((key) => r[key] === chosen[key]),
  );
  f.save(
    'backtests',
    predictions.filter((_, i) => i !== sample),
  );
  assert.throws(f.read, /incomplete backtest/);
  f.save('backtests', [...predictions, predictions[sample]]);
  assert.throws(f.read, /duplicate backtest/);
  const wrongActual = { ...predictions[sample], actual: '0.00001' };
  f.save('backtests', predictions.with(sample, wrongActual));
  assert.throws(f.read, /actual disagrees with market history/);
  const wrongHorizon = { ...predictions[sample], horizon: '0' };
  f.save('backtests', predictions.with(sample, wrongHorizon));
  assert.throws(f.read, /invalid horizon/);
});
