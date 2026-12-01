import { useEffect, useRef, useState } from 'react';
import { Clock3, List, ShieldCheck } from 'lucide-react';
import dataset from 'virtual:peakplan-data';
import { dateLabel, markets, metricNames, modelName, money, moneyExact, show } from './format';
import type { BacktestFold, BacktestPoint, Metric, Month, Region, Score } from './types';
import './accuracy.css';

function errorLabel(value: number, metric: Metric) {
  return metric === 'occupancy' ? value.toFixed(2) + ' pp' : moneyExact(value);
}

function reduction(modelError: number, benchmarkError: number) {
  return benchmarkError > 0 ? (100 * (benchmarkError - modelError)) / benchmarkError : null;
}

function meanError(points: BacktestPoint[], field: 'value' | 'baseline', metric: Metric) {
  const sum = points.reduce((total, p) => total + Math.abs(p[field] - p.actual), 0);
  return ((metric === 'occupancy' ? 100 : 1) * sum) / points.length;
}

function PooledScores({ score, metric, level }: { score: Score; metric: Metric; level: number }) {
  const gain = reduction(score.mae, score.baseline);
  const matched = Math.abs(score.mae - score.baseline) < 1e-9;
  const direction = gain !== null && gain < 0 ? 'higher' : 'lower';
  const improvement = gain === null ? '—' : Math.abs(gain).toFixed(1) + '%';
  const nominal = Math.round(100 * level);
  return (
    <div className="audit-metrics">
      <div className="audit-stat audit-featured">
        <span>Mean absolute error</span>
        <strong>{errorLabel(score.mae, metric)}</strong>
        <small>
          {metric === 'occupancy'
            ? 'Percentage points of occupancy'
            : 'USD per occupied room night'}
        </small>
      </div>
      <div className="audit-stat">
        <span>Error vs. repeating last year</span>
        <strong>{improvement}</strong>
        <small>
          {gain === null
            ? 'Benchmark error is zero'
            : matched
              ? 'Same average error as the benchmark'
              : `Selected model has ${direction} average error`}
          {' · '}
          {errorLabel(score.baseline, metric)} benchmark
        </small>
      </div>
      <div className="audit-stat">
        <span>Actuals inside the forecast range</span>
        <strong>{score.coverage.toFixed(1)}%</strong>
        <small>Observed coverage of the nominal {nominal}% range</small>
      </div>
    </div>
  );
}

function validationWindow(fold: BacktestFold) {
  return (
    dateLabel(fold.points[0].month, 'compact') +
    ' – ' +
    dateLabel(fold.points.at(-1)!.month, 'compact')
  );
}

function FoldChart({
  fold,
  metric,
  range,
  sameForecast,
}: {
  fold: BacktestFold;
  metric: Metric;
  range: boolean;
  sameForecast: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => setWidth(Math.max(220, Math.floor(element.clientWidth)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const values = fold.points.flatMap((p) =>
    range ? [p.actual, p.value, p.baseline, p.lower, p.upper] : [p.actual, p.value, p.baseline],
  );
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = Math.max((max - min) * 0.1, metric === 'occupancy' ? 0.01 : 1);
  const low = Math.max(0, min - padding);
  const high = metric === 'occupancy' ? Math.min(1, max + padding) : max + padding;
  const left = metric === 'occupancy' ? 51 : 47;
  const right = width - 27;
  const bottom = 164;
  const top = 16;
  const step = (right - left) / Math.max(1, fold.points.length - 1);
  const x = (i: number) => left + i * step;
  const y = (v: number) => bottom - ((v - low) * (bottom - top)) / (high - low);
  const coords = (key: Exclude<keyof BacktestPoint, 'month'>) =>
    fold.points.map((p, i) => `${x(i)},${y(p[key])}`);
  const ticks =
    width < 380
      ? [0, 4, 8, fold.points.length - 1]
      : width < 620
        ? [0, 2, 4, 6, 8, fold.points.length - 1]
        : fold.points.map((_, i) => i);

  return (
    <div ref={container} className="audit-plot">
      <svg
        viewBox={`0 0 ${width} 202`}
        role="img"
        aria-label={
          metricNames[metric] +
          ', ' +
          validationWindow(fold) +
          '. Observed values and forecasts are listed in the comparison table.'
        }
      >
        {[0, 1, 2, 3, 4].map((i) => {
          const v = low + ((high - low) * i) / 4;
          return (
            <g key={i}>
              <line x1={left} x2={right} y1={y(v)} y2={y(v)} className="audit-gridline" />
              <text x={left - 8} y={y(v) + 4} textAnchor="end">
                {metric === 'occupancy' ? (v * 100).toFixed(0) + '%' : money(v)}
              </text>
            </g>
          );
        })}
        {range && (
          <polygon
            className="audit-band"
            points={[...coords('upper'), ...coords('lower').reverse()].join(' ')}
          />
        )}
        {!sameForecast && (
          <polyline className="audit-line audit-baseline" points={coords('baseline').join(' ')} />
        )}
        <polyline className="audit-line audit-model" points={coords('value').join(' ')} />
        <polyline className="audit-line audit-actual" points={coords('actual').join(' ')} />
        {fold.points.map((point, i) => (
          <g key={point.month}>
            <circle cx={x(i)} cy={y(point.actual)} r="3" className="audit-marker" />
            {ticks.includes(i) && (
              <text textAnchor="middle" x={x(i)} y={bottom + 20}>
                {dateLabel(point.month, 'short')}
              </text>
            )}
            <rect x={x(i) - step / 2} y={top} width={step} height={bottom - top} fill="transparent">
              <title>{`${dateLabel(point.month)} · Actual ${show(metric, point.actual)} · Forecast ${show(metric, point.value)} · Last year ${show(metric, point.baseline)}`}</title>
            </rect>
          </g>
        ))}
      </svg>
    </div>
  );
}

interface FoldProps {
  folds: BacktestFold[];
  metric: Metric;
  level: number;
  cutoff: string | null;
  onCutoff: (cutoff: string) => void;
}

function FoldEvidence({ folds, metric, level, cutoff, onCutoff }: FoldProps) {
  const [range, setRange] = useState(false);
  const fold = folds.find((f) => f.origin === cutoff) ?? folds.at(-1)!;
  const sameForecast = fold.points.every((p) => Math.abs(p.value - p.baseline) < 1e-9);
  const nominal = Math.round(level * 100);
  function mae(field: 'value' | 'baseline') {
    return errorLabel(meanError(fold.points, field, metric), metric);
  }
  return (
    <section className="panel audit-fold" aria-labelledby="audit-fold-title">
      <div className="audit-chart-heading">
        <div>
          <h2 id="audit-fold-title">Forecast vs. actual</h2>
          <p>
            {metricNames[metric]} · {validationWindow(fold)}
          </p>
        </div>
        <label className="audit-cutoff">
          Training cutoff
          <select value={fold.origin} onChange={(e) => onCutoff(e.target.value)}>
            {folds.map((f) => (
              <option key={f.origin} value={f.origin}>
                {dateLabel(f.origin, 'compact')}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="audit-chart-controls">
        <div className="audit-key">
          <span>
            <i className="audit-key-actual" />
            Actual
          </span>
          <span>
            <i className="audit-key-model" />
            {sameForecast ? 'Forecast = last year' : 'Forecast'}
          </span>
          {!sameForecast && (
            <span>
              <i className="audit-key-benchmark" />
              Last year
            </span>
          )}
        </div>
        <label className="audit-range-control">
          <input type="checkbox" checked={range} onChange={(e) => setRange(e.target.checked)} />
          Show {nominal}% range
        </label>
      </div>
      <FoldChart fold={fold} metric={metric} range={range} sameForecast={sameForecast} />
      <p className="audit-fold-note">
        Mean absolute error at this cutoff <b>{mae('value')}</b> · Last-year benchmark{' '}
        <b>{mae('baseline')}</b>
      </p>
      <details className="data-table audit-table">
        <summary>
          <List size={15} /> Monthly comparison
        </summary>
        <div className="table-scroll">
          <table>
            <caption className="sr-only">
              {metricNames[metric]} backtest at the {dateLabel(fold.origin)} cutoff
            </caption>
            <thead>
              <tr>
                <th>Test month</th>
                <th>Actual</th>
                <th>Forecast</th>
                <th>Last year</th>
                <th>{nominal}% range</th>
              </tr>
            </thead>
            <tbody>
              {fold.points.map((p) => (
                <tr key={p.month}>
                  <th scope="row">{dateLabel(p.month, 'compact')}</th>
                  <td>{show(metric, p.actual)}</td>
                  <td>{show(metric, p.value)}</td>
                  <td>{show(metric, p.baseline)}</td>
                  <td>
                    {show(metric, p.lower)} – {show(metric, p.upper)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function HorizonEvidence({ folds, metric }: { folds: BacktestFold[]; metric: Metric }) {
  return (
    <section className="panel audit-horizon" aria-labelledby="horizon-title">
      <h2 id="horizon-title">Error by forecast horizon</h2>
      <p>
        Mean absolute error pooled across all {folds.length} cutoffs. A positive reduction means a
        smaller error than repeating last year.
      </p>
      <table>
        <caption className="sr-only">
          {metricNames[metric]} mean absolute error by months ahead
        </caption>
        <thead>
          <tr>
            <th>Months ahead</th>
            <th>Model MAE</th>
            <th>Last-year MAE</th>
            <th>Reduction</th>
          </tr>
        </thead>
        <tbody>
          {[0, 3, 6, 9].map((start) => {
            const points = folds.flatMap((fold) => fold.points.slice(start, start + 3));
            const mae = meanError(points, 'value', metric);
            const baseline = meanError(points, 'baseline', metric);
            const gain = reduction(mae, baseline);
            const direction =
              gain === null || Math.abs(gain) < 0.05 ? 'even' : gain > 0 ? 'lower' : 'higher';
            const value =
              gain === null
                ? 'N/A'
                : (direction === 'lower' ? '+' : direction === 'higher' ? '−' : '') +
                  Math.abs(gain).toFixed(1) +
                  '%';
            return (
              <tr key={start}>
                <th scope="row">
                  {start + 1}–{start + 3}
                </th>
                <td>{errorLabel(mae, metric)}</td>
                <td>{errorLabel(baseline, metric)}</td>
                <td
                  data-direction={direction}
                  title={gain === null ? 'Baseline error is zero' : undefined}
                >
                  {value}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

interface AccuracyProps {
  region: Region;
  months: Month[];
  metric: Metric;
  onMetric: (metric: Metric) => void;
  cutoff: string | null;
  onCutoff: (cutoff: string) => void;
}

export function Accuracy({ region, months, metric, onMetric, cutoff, onCutoff }: AccuracyProps) {
  const score = dataset.accuracy?.[region][metric];
  const folds = dataset.backtests?.[region][metric];
  const model = months[0][metric];
  const uniqueMonths =
    folds && new Set(folds.flatMap((fold) => fold.points.map((p) => p.month))).size;
  const trainingWindow =
    model.window === 'since_2022'
      ? 'Training history since January 2022'
      : model.window === 'all_history'
        ? 'Full available training history'
        : model.window;
  return (
    <div className="audit-layout">
      <section className="panel audit-summary" aria-labelledby="audit-title">
        <div className="audit-top">
          <div>
            <h2 id="audit-title">
              {markets[region]} {metric === 'adr' ? 'room rate' : 'occupancy'}
            </h2>
            <p>
              {modelName(model.model)} · {trainingWindow}
            </p>
          </div>
          <div className="switch" role="group" aria-label="Backtest metric">
            {(['occupancy', 'adr'] as const).map((m) => (
              <button key={m} type="button" aria-pressed={metric === m} onClick={() => onMetric(m)}>
                {m === 'occupancy' ? 'Occupancy' : 'Room rate'}
              </button>
            ))}
          </div>
        </div>
        {score ? (
          <>
            <PooledScores score={score} metric={metric} level={model.level} />
            <p className="audit-summary-note">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>
                {score.origins} overlapping {months.length}-month tests · {score.count}{' '}
                forecast–actual pairs
                {uniqueMonths ? ' across ' + uniqueMonths + ' distinct months' : ''} (
                {dateLabel(score.start, 'compact')} – {dateLabel(score.end, 'compact')}). These same
                cutoffs informed model selection.
              </span>
            </p>
          </>
        ) : (
          <div className="pending">
            <Clock3 size={21} />
            <h3>Backtest results pending</h3>
            <p>
              The selected model’s historical error will appear here when the evaluation export is
              available.
            </p>
          </div>
        )}
      </section>
      {folds && folds.length > 0 && (
        <>
          <FoldEvidence
            folds={folds}
            metric={metric}
            level={model.level}
            cutoff={cutoff}
            onCutoff={onCutoff}
          />
          <HorizonEvidence folds={folds} metric={metric} />
        </>
      )}
    </div>
  );
}
