import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChartNoAxesCombined, Table2 } from 'lucide-react';
import type { HistoryPoint, Metric, Month } from './types';
import { dateLabel, metricNames, money, show } from './format';

interface Props {
  observed: HistoryPoint[];
  months: Month[];
  metric: Metric;
  selected: number;
  select: (index: number) => void;
  market: string;
  controls: ReactNode;
}

function axisBounds(values: number[], metric: Metric) {
  const scale = metric === 'occupancy' ? 100 : 1;
  const low = Math.min(...values) * scale;
  const high = Math.max(...values) * scale;
  const roughStep = Math.max(high - low, metric === 'occupancy' ? 4 : 8) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const steps = [1, 2, 2.5, 5, 10].map((size) => size * magnitude);
  const step = steps.reduce((best, size) =>
    Math.abs(size - roughStep) < Math.abs(best - roughStep) ? size : best,
  );
  const floor = Math.max(0, Math.floor((low - 0.05 * step) / step) * step);
  const ceiling = Math.ceil((high + 0.05 * step) / step) * step;
  const top = metric === 'occupancy' ? Math.min(100, ceiling) : ceiling;
  const ticks = Array.from(
    { length: Math.floor((top - floor) / step + 1e-7) + 1 },
    (_, i) => (floor + i * step) / scale,
  );
  return { low: floor / scale, high: top / scale, ticks };
}

export function Trend({ observed, months, metric, selected, select, market, controls }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const [inspected, inspect] = useState<number | null>(null);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const measure = () => setWidth(Math.max(200, Math.round(node.clientWidth)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const estimates = months.map((month) => month[metric]);
  const dates = [...observed.map((month) => month.month), ...months.map((month) => month.month)];
  const boundary = observed.length;
  const active = inspected !== null && inspected < dates.length ? inspected : boundary + selected;
  const historical = active < boundary;
  const activeValue = historical ? observed[active][metric] : estimates[active - boundary].value;
  const title = metric === 'occupancy' ? 'Occupancy outlook' : 'Room rate outlook';
  const level = Math.round(estimates[0].level * 100);
  const overlap = estimates.every(
    (estimate) => Math.abs(estimate.value - estimate.lastYear) < 1e-8,
  );
  const axis = axisBounds(
    [
      ...observed.map((m) => m[metric]),
      ...estimates.flatMap((e) => [e.lower, e.upper, e.lastYear]),
    ],
    metric,
  );
  const left = width < 400 ? 36 : 43;
  const right = width - 9;
  const spacing = (right - left) / (dates.length - 1);
  const x = (index: number) => left + index * spacing;
  const plotTop = 28;
  const plotBottom = width < 400 ? 158 : 174;
  const y = (value: number) =>
    plotBottom - ((value - axis.low) / (axis.high - axis.low)) * (plotBottom - plotTop);
  const xy = (index: number, value: number) => x(index) + ',' + y(value);
  const split = boundary ? x(boundary - 0.5) : left;
  const actualPoints = observed.map((month, i) => xy(i, month[metric]));
  const forecastPoints = estimates.map((e, i) => xy(boundary + i, e.value));
  const bandPoints = [
    ...estimates.map((e, i) => xy(boundary + i, e.upper)),
    ...estimates.map((e, i) => xy(boundary + i, e.lower)).reverse(),
  ];

  // Anchor labels to real source months; reserve the cutoff and the final month at every width.
  const tickIndices = new Set([0, boundary, dates.length - 1]);
  const gap = width < 480 ? 68 : 85;
  for (let i = 0; i < dates.length; i++) {
    if (
      Number(dates[i].slice(5)) % 3 === 1 &&
      [...tickIndices].every((t) => Math.abs(x(t) - x(i)) >= gap)
    ) {
      tickIndices.add(i);
    }
  }
  function pointAt(event: React.PointerEvent<SVGSVGElement> | React.MouseEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const localX = ((event.clientX - box.left) * width) / box.width;
    const localY = ((event.clientY - box.top) * (plotBottom + 30)) / box.height;
    if (localX < left - 4 || localX > right + 4 || localY < plotTop || localY > plotBottom + 6)
      return null;
    return Math.max(0, Math.min(dates.length - 1, Math.round((localX - left) / spacing)));
  }
  const monthLabel = (key: string) => dateLabel(key, 'short') + ' ’' + key.slice(2, 4);
  return (
    <section className="panel outlook-chart-panel" aria-labelledby="outlook-trend-title">
      <div className="outlook-panel-heading">
        <div>
          <div className="eyebrow">
            <ChartNoAxesCombined size={15} /> {market}
          </div>
          <h2 id="outlook-trend-title">{title}</h2>
        </div>
        {controls}
      </div>
      <div className="outlook-legend" aria-label="Chart legend">
        {boundary > 0 && (
          <span>
            <i className="line-key observed" />
            Observed
          </span>
        )}
        <span>
          <i className="line-key forecast" />
          Forecast
        </span>
        <span>
          <i className="line-key previous" />
          Last year
        </span>
        <span>
          <i className="line-key range" />
          {level}% range
        </span>
      </div>
      <div className="outlook-svg-frame" ref={container}>
        <svg
          className="outlook-svg"
          viewBox={'0 0 ' + width + ' ' + (plotBottom + 30)}
          role="img"
          aria-labelledby="outlook-plot-description"
          onPointerMove={(event) => inspect(pointAt(event))}
          onPointerLeave={() => inspect(null)}
          onClick={(event) => {
            const i = pointAt(event);
            if (i !== null) {
              inspect(i);
              if (i >= boundary) select(i - boundary);
            }
          }}
        >
          <title id="outlook-plot-description">
            {market} {metricNames[metric]}.{' '}
            {boundary > 0 &&
              'Observed from ' +
                dateLabel(dates[0]) +
                ' to ' +
                dateLabel(dates[boundary - 1]) +
                '. '}
            Forecast from {dateLabel(months[0].month)} to{' '}
            {dateLabel(months[months.length - 1].month)}. Monthly values appear in the table below.
          </title>
          <rect
            className="outlook-forecast-zone"
            x={split}
            y={plotTop}
            width={right - split}
            height={plotBottom - plotTop}
          />
          {axis.ticks.map((t) => (
            <g key={t}>
              <line className="outlook-gridline" x1={left} x2={right} y1={y(t)} y2={y(t)} />
              <text className="outlook-tick" x={left - 7} y={y(t) + 3} textAnchor="end">
                {metric === 'occupancy' ? +(t * 100).toFixed(1) + '%' : money(t)}
              </text>
            </g>
          ))}
          {boundary > 0 && (
            <>
              <text className="outlook-zone-label" x={left + 3} y={16}>
                OBSERVED
              </text>
              <line
                className="outlook-cutoff"
                x1={split}
                x2={split}
                y1={plotTop - 8}
                y2={plotBottom}
              />
            </>
          )}
          <text className="outlook-zone-label projected" x={split + 5} y={16}>
            FORECAST
          </text>
          <polygon points={bandPoints.join(' ')} className="outlook-band-fill" />
          {actualPoints.length > 0 && (
            <polyline points={actualPoints.join(' ')} className="outlook-line actuals" />
          )}
          {actualPoints.length > 0 && (
            <line
              x1={x(boundary - 1)}
              y1={y(observed[boundary - 1][metric])}
              x2={x(boundary)}
              y2={y(estimates[0].value)}
              className="outlook-line handover"
            />
          )}
          <polyline points={forecastPoints.join(' ')} className="outlook-line forecast" />
          <polyline
            points={estimates.map((e, i) => xy(boundary + i, e.lastYear)).join(' ')}
            className="outlook-line baseline"
          />
          <line
            className="outlook-crosshair"
            x1={x(active)}
            x2={x(active)}
            y1={plotTop}
            y2={plotBottom}
          />
          <circle className="outlook-focus-dot" cx={x(active)} cy={y(activeValue)} r="4.8" />
          {[...tickIndices]
            .sort((a, b) => a - b)
            .map((i) => (
              <text
                key={dates[i]}
                className="outlook-tick"
                y={plotBottom + 19}
                x={x(i)}
                textAnchor={i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'}
              >
                {monthLabel(dates[i])}
              </text>
            ))}
        </svg>
      </div>
      <div className="outlook-readout">
        <strong>{dateLabel(dates[active], 'compact')}</strong>
        <span>
          {historical ? 'Observed' : 'Forecast'} <b>{show(metric, activeValue)}</b>
        </span>
        {!historical && (
          <span>
            Last year <b>{show(metric, estimates[active - boundary].lastYear)}</b>
          </span>
        )}
      </div>
      {overlap && (
        <p className="outlook-overlap">
          The forecast repeats last year’s values. The two lines overlap.
        </p>
      )}
      <details className="data-table outlook-values">
        <summary>
          <Table2 size={15} />
          View monthly figures
        </summary>
        <div className="table-scroll" tabIndex={0} aria-label="Monthly figures">
          <table>
            <caption className="sr-only">
              {market} historical and forecast {metricNames[metric]}
            </caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Series</th>
                <th scope="col">{metric === 'occupancy' ? 'Occupancy' : 'ADR'}</th>
                <th scope="col">{level}% range</th>
                <th scope="col">Last year</th>
              </tr>
            </thead>
            <tbody>
              {observed.map((m) => (
                <tr key={m.month}>
                  <th scope="row">{dateLabel(m.month, 'compact')}</th>
                  <td>Observed</td>
                  <td>{show(metric, m[metric])}</td>
                  <td>—</td>
                  <td>—</td>
                </tr>
              ))}
              {months.map((m) => (
                <tr key={m.month}>
                  <th scope="row">{dateLabel(m.month, 'compact')}</th>
                  <td>Forecast</td>
                  <td>{show(metric, m[metric].value)}</td>
                  <td>
                    {show(metric, m[metric].lower)} – {show(metric, m[metric].upper)}
                  </td>
                  <td>{show(metric, m[metric].lastYear)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
