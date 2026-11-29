import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
} from 'lucide-react';
import type { Band, Metric, Month } from './types';
import { bands, change, dateLabel, metricNames, percent, show, yearAgo } from './format';
import { Trend } from './Trend';

export function BandLabel({ band }: { band: Band }) {
  return (
    <span className={'band ' + band}>
      <i aria-hidden="true" />
      {bands[band]}
    </span>
  );
}
export function SwitchMetric({
  metric,
  onChange,
}: {
  metric: Metric;
  onChange: (metric: Metric) => void;
}) {
  return (
    <div className="switch" role="group" aria-label="Displayed metric">
      {(['occupancy', 'adr'] as const).map((m) => (
        <button key={m} type="button" aria-pressed={metric === m} onClick={() => onChange(m)}>
          {m === 'adr' ? 'Room rate' : 'Occupancy'}
        </button>
      ))}
    </div>
  );
}
interface Props {
  months: Month[];
  index: number;
  select: (index: number) => void;
  market: string;
  openScenario: () => void;
}
export function Outlook({ months, index, select, market, openScenario }: Props) {
  const [metric, setMetric] = useState<Metric>('occupancy');
  const detail = useRef<HTMLElement>(null);
  const calendar = useRef<HTMLElement>(null);
  const moveToDetail = useRef(false);
  const month = months[index];
  function focusDetail() {
    detail.current?.focus({ preventScroll: true });
    detail.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  useEffect(() => {
    if (moveToDetail.current) {
      focusDetail();
      moveToDetail.current = false;
    }
  }, [index]);
  function chooseTile(i: number) {
    if (window.matchMedia('(max-width: 760px)').matches) {
      if (i === index) focusDetail();
      else moveToDetail.current = true;
    }
    select(i);
  }
  return (
    <>
      <div className="outlook-layout">
        <section ref={calendar} className="panel calendar-panel" aria-labelledby="calendar-title">
          <div className="section-head">
            <div>
              <div className="eyebrow">
                <CalendarDays size={14} /> {market}
              </div>
              <h2 id="calendar-title">Forecast calendar</h2>
            </div>
            <SwitchMetric metric={metric} onChange={setMetric} />
          </div>
          <div className="calendar" aria-label="Forecast months">
            {months.map((item, i) => (
              <button
                key={item.month}
                type="button"
                className={'tile ' + item.band}
                aria-label={
                  dateLabel(item.month) +
                  ', ' +
                  show(metric, item[metric].value) +
                  ', ' +
                  bands[item.band] +
                  ' demand'
                }
                aria-pressed={index === i}
                onClick={() => chooseTile(i)}
              >
                <span className="tile-date">
                  {dateLabel(item.month, 'short')} <small>{item.month.slice(0, 4)}</small>
                </span>
                <strong>
                  {metric === 'occupancy'
                    ? percent(item.occupancy.value)
                    : show('adr', item.adr.value)}
                </strong>
                <BandLabel band={item.band} />
              </button>
            ))}
          </div>
          <p className="calendar-note">
            Demand labels compare occupancy with this market’s previous 36 months.
          </p>
        </section>
        <section
          ref={detail}
          tabIndex={-1}
          className="panel detail-panel"
          aria-label="Month detail"
          aria-live="polite"
        >
          <div className="detail-intro">
            <div className="eyebrow">Month detail</div>
            <div className="month-buttons">
              <button
                aria-label="Previous month"
                disabled={index === 0}
                onClick={() => select(index - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                aria-label="Next month"
                disabled={index === months.length - 1}
                onClick={() => select(index + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
          <h2>{dateLabel(month.month)}</h2>
          <div className="detail-sub">
            {market}
            <span>·</span>
            <BandLabel band={month.band} />
          </div>
          {(['occupancy', 'adr'] as const).map((key) => {
            const est = month[key];
            const Icon = key === 'occupancy' ? BedDouble : CircleDollarSign;
            return (
              <div className="detail-metric" key={key}>
                <div className="metric-name">
                  <Icon size={16} />
                  {metricNames[key]}
                </div>
                <div className="detail-value">{show(key, est.value)}</div>
                <div className="comparison">
                  <span>{Math.round(est.level * 100)}% prediction range</span>
                  <strong>
                    {show(key, est.lower)} – {show(key, est.upper)}
                  </strong>
                </div>
                <div className="comparison">
                  <span>{dateLabel(yearAgo(month.month), 'compact')} actual</span>
                  <strong>
                    {show(key, est.lastYear)}{' '}
                    <small>({change(key, est.value - est.lastYear)})</small>
                  </strong>
                </div>
              </div>
            );
          })}
          <button className="primary" onClick={openScenario}>
            Plan a scenario <ArrowRight size={16} />
          </button>
          <button
            className="mobile-back"
            onClick={() =>
              calendar.current
                ?.querySelector<HTMLButtonElement>('.tile[aria-pressed="true"]')
                ?.focus()
            }
          >
            Back to calendar
          </button>
        </section>
      </div>
      <Trend months={months} metric={metric} selected={index} select={select} market={market} />
    </>
  );
}
