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
