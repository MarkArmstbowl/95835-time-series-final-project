import { useEffect, useRef, useState } from 'react';
import { ChartNoAxesCombined, Table2 } from 'lucide-react';
import type { Metric, Month } from './types';
import { dateLabel, money, show } from './format';

interface Props {
  months: Month[];
  metric: Metric;
  selected: number;
  select: (i: number) => void;
  market: string;
}
export function Trend({ months, metric, selected, select, market }: Props) {
  const [range, setRange] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const update = () => setWidth(Math.max(220, Math.floor(node.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const title = metric === 'occupancy' ? 'Occupancy' : 'Average daily rate';
  const values = months.map((m) => m[metric]);
  const plotValues = values.flatMap((v) =>
    range ? [v.value, v.lastYear, v.lower, v.upper] : [v.value, v.lastYear],
  );
  const floor = Math.min(...plotValues);
  const ceiling = Math.max(...plotValues);
  const step = metric === 'occupancy' ? 0.05 : ceiling - floor > 120 ? 50 : 10;
  const lo = Math.max(0, Math.floor((floor - step / 3) / step) * step);
  const roundedHigh = Math.ceil((ceiling + step / 3) / step) * step;
  const hi = Math.max(lo + step, metric === 'occupancy' ? Math.min(1, roundedHigh) : roundedHigh);
  const left = 48;
  const spacing = (width - left - 19) / (months.length - 1);
  const x = (i: number) => left + i * spacing;
  const y = (n: number) => 155 - ((n - lo) / (hi - lo)) * 125;
  const points = (field: 'value' | 'lastYear' | 'upper' | 'lower') =>
    values.map((v, i) => x(i) + ',' + y(v[field]));
  const level = Math.round(values[0].level * 100);
  return (
    <section className="panel trend" aria-label="Year comparison">
      <div className="section-head">
        <div>
          <div className="eyebrow">
            <ChartNoAxesCombined size={15} /> Year comparison
          </div>
          <h2>{title} across the year</h2>
          <p>{market} forecast and actuals from the same months a year earlier.</p>
        </div>
        <label className="check">
          <input type="checkbox" checked={range} onChange={(e) => setRange(e.target.checked)} />{' '}
          Show {level}% range
        </label>
      </div>
      <div className="chart-legend">
        <span>
          <i />
          Forecast
        </span>
        <span>
          <i />
          Last year
        </span>
      </div>
      <div className="chart-scroll" ref={container}>
        <svg
          className="chart"
          viewBox={'0 0 ' + width + ' 200'}
          role="img"
          aria-label={
            market +
            ' monthly ' +
            title.toLowerCase() +
            ' forecast compared with last year. Values in the table below.'
          }
        >
          {[0, 1, 2, 3, 4].map((i) => {
            const n = lo + ((hi - lo) * i) / 4;
            return (
              <g key={i}>
                <line x1={left} y1={y(n)} x2={width - 15} y2={y(n)} className="gridline" />
                <text x={left - 8} y={y(n) + 4} textAnchor="end">
                  {metric === 'occupancy' ? (100 * n).toFixed(1) + '%' : money(n)}
                </text>
              </g>
            );
          })}
          {range && (
            <polygon
              points={[...points('upper'), ...points('lower').reverse()].join(' ')}
              fill="#d6e6d8"
              opacity=".72"
            />
          )}
          <line x1={x(selected)} x2={x(selected)} y1="22" y2="157" className="cursor-line" />
          <polyline points={points('lastYear').join(' ')} className="series previous" />
          <polyline points={points('value').join(' ')} className="series forecast" />
          {months.map((m, i) => (
            <g key={m.month}>
              <circle
                cx={x(i)}
                cy={y(m[metric].value)}
                r={selected === i ? 6 : 3}
                className="chart-dot"
              />
              {(width > 600 ||
                i === months.length - 1 ||
                (i % 2 === 0 && i < months.length - 2)) && (
                <text x={x(i)} y="183" textAnchor="middle">
                  {dateLabel(m.month, 'short')}
                </text>
              )}
              <rect
                x={x(i) - spacing / 2}
                y="18"
                width={spacing}
                height="145"
                fill="transparent"
                onClick={() => select(i)}
                style={{ cursor: 'pointer' }}
              >
                <title>
                  {dateLabel(m.month)} · {show(metric, m[metric].value)}
                </title>
              </rect>
            </g>
          ))}
        </svg>
      </div>
      <details className="data-table">
        <summary>
          <Table2 size={16} /> View monthly figures
        </summary>
        <div className="table-scroll">
          <table>
            <caption className="sr-only">
              {market} — {title}
            </caption>
            <thead>
              <tr>
                <th>Month</th>
                <th>Forecast</th>
                <th>{level}% range</th>
                <th>Last year</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <th>{dateLabel(m.month, 'compact')}</th>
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
