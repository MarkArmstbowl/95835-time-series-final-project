import { useEffect, useRef } from 'react';
import { ArrowRight, BedDouble, ChevronLeft, ChevronRight, CircleDollarSign } from 'lucide-react';
import dataset from 'virtual:peakplan-data';
import type { Band, Metric, Month, Region } from './types';
import { bands, change, dateLabel, metricNames, show, yearAgo } from './format';
import { Trend } from './Trend';
import './outlook.css';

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
  region: Region;
  market: string;
  metric: Metric;
  onMetric: (metric: Metric) => void;
  openScenario: () => void;
}

export function Outlook({
  months,
  index,
  select,
  region,
  market,
  metric,
  onMetric,
  openScenario,
}: Props) {
  const detail = useRef<HTMLElement>(null);
  const calendar = useRef<HTMLElement>(null);
  const moveToDetail = useRef(false);
  const month = months[index];
  const recent = (dataset.history[region] ?? []).slice(-24);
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
    <div className="outlook-board">
      <Trend
        key={region + metric}
        observed={recent}
        months={months}
        selected={index}
        metric={metric}
        select={select}
        market={market}
        controls={<SwitchMetric metric={metric} onChange={onMetric} />}
      />
      <section
        className="panel outlook-calendar-panel"
        ref={calendar}
        aria-labelledby="calendar-title"
      >
        <div className="outlook-panel-heading">
          <div>
            <div className="eyebrow">
              {dateLabel(months[0].month, 'compact')} –{' '}
              {dateLabel(months[months.length - 1].month, 'compact')}
            </div>
            <h2 id="calendar-title">Forecast calendar</h2>
          </div>
          <p className="outlook-calendar-unit">
            {metric === 'occupancy' ? 'Occupancy · % of rooms' : 'Average daily rate · USD'}
          </p>
        </div>
        <div className="calendar" aria-label="Forecast months">
          {months.map((item, i) => (
            <button
              key={item.month}
              type="button"
              className={'tile ' + (metric === 'occupancy' ? item.band : 'rate')}
              aria-label={
                dateLabel(item.month) +
                ', ' +
                show(metric, item[metric].value) +
                (metric === 'occupancy'
                  ? ', ' + bands[item.band] + ' demand'
                  : ', ' + change(metric, item.adr.value - item.adr.lastYear) + ' year over year')
              }
              aria-pressed={index === i}
              onClick={() => chooseTile(i)}
            >
              <span className="tile-date">
                {dateLabel(item.month, 'short')} <small>{item.month.slice(0, 4)}</small>
              </span>
              <strong>{show(metric, item[metric].value)}</strong>
              {metric === 'occupancy' ? (
                <BandLabel band={item.band} />
              ) : (
                <span className="outlook-rate-change">
                  {change('adr', item.adr.value - item.adr.lastYear)} YoY
                </span>
              )}
            </button>
          ))}
        </div>
        <p className="calendar-note">
          {metric === 'occupancy'
            ? 'Demand labels compare occupancy with this market’s previous 36 observed months.'
            : 'Year-over-year change uses the observed rate for the same month a year earlier.'}
        </p>
      </section>
      <section
        ref={detail}
        tabIndex={-1}
        className="panel detail-panel outlook-detail"
        aria-label="Month detail"
      >
        <div className="detail-intro">
          <div className="eyebrow">Selected month</div>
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
        <div aria-live="polite" aria-atomic="true">
          <h2>{dateLabel(month.month)}</h2>
          <div className="detail-sub">
            {market}
            <span>·</span>
            <BandLabel band={month.band} />
          </div>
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
                  {show(key, est.lastYear)} <small>({change(key, est.value - est.lastYear)})</small>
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
  );
}
