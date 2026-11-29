import { useState } from 'react';
import { Calculator, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { Month } from './types';
import { dateLabel, money, moneyExact, percent } from './format';

interface Props {
  month: Month;
  months: Month[];
  index: number;
  select: (i: number) => void;
  market: string;
}
export function Scenario({ month, months, index, select, market }: Props) {
  const [rooms, setRooms] = useState('100');
  const [adjustment, setAdjustment] = useState(0);
  const [edits, setEdits] = useState<Record<string, { rate?: string; occupancy?: string }>>({});
  const context = market + '/' + month.month;
  const inputs = edits[context] ?? {};
  const rateText = inputs.rate ?? month.adr.value.toFixed(2);
  const occupancyText = inputs.occupancy ?? (month.occupancy.value * 100).toFixed(1);
  const rate = Number(rateText);
  const occupancy = Number(occupancyText) / 100;
  const days = new Date(
    Date.UTC(Number(month.month.slice(0, 4)), Number(month.month.slice(5)), 0),
  ).getUTCDate();
  const valid =
    rooms.trim() !== '' &&
    Number.isInteger(Number(rooms)) &&
    Number(rooms) >= 1 &&
    Number(rooms) <= 10000 &&
    rateText.trim() !== '' &&
    Number.isFinite(rate) &&
    rate >= 0.01 &&
    rate <= 10000 &&
    occupancyText.trim() !== '' &&
    Number.isFinite(occupancy) &&
    occupancy >= 0 &&
    occupancy <= 1;
  const roomNights = Number(rooms) * days * occupancy;
  const base = roomNights * rate;
  const newRate = rate * (1 + adjustment / 100);
  const revenue = roomNights * newRate;
  function edit(field: 'occupancy' | 'rate', value: string) {
    setEdits((prev) => ({ ...prev, [context]: { ...prev[context], [field]: value } }));
  }
  function reset() {
    setEdits((prev) => ({ ...prev, [context]: {} }));
    setRooms('100');
    setAdjustment(0);
  }
  return (
    <div className="work-layout">
      <section className="panel work-panel">
        <div className="section-head">
          <div>
            <div className="eyebrow">
              <SlidersHorizontal size={15} /> Assumptions
            </div>
            <h2>Build a scenario</h2>
          </div>
          <button className="text-button" onClick={reset}>
            <RotateCcw size={14} /> Reset
          </button>
        </div>
        <label className="field">
          Planning month
          <select value={index} onChange={(e) => select(Number(e.target.value))}>
            {months.map((m, i) => (
              <option key={m.month} value={i}>
                {dateLabel(m.month)}
              </option>
            ))}
          </select>
        </label>
        <div className="field-grid">
          <label className="field">
            Available rooms
            <input
              type="number"
              min="1"
              max="10000"
              step="1"
              value={rooms}
              onChange={(e) => setRooms(e.target.value)}
            />
          </label>
          <label className="field">
            Assumed occupancy (%)
            <input
              type="number"
              min="0"
              max="100"
              step=".1"
              value={occupancyText}
              onChange={(e) => edit('occupancy', e.target.value)}
            />
          </label>
        </div>
        <label className="field">
          Base nightly rate ($)
          <input
            type="number"
            min=".01"
            max="10000"
            step=".01"
            value={rateText}
            onChange={(e) => edit('rate', e.target.value)}
          />
        </label>
        <p className="helper">
          Market reference for {dateLabel(month.month, 'short')}: {percent(month.occupancy.value)}{' '}
          occupancy and {moneyExact(month.adr.value)} per night.
        </p>
        <div className="slider-label">
          <label htmlFor="rate-shift">Rate adjustment</label>
          <output htmlFor="rate-shift">
            {adjustment > 0 ? '+' : ''}
            {adjustment}%
          </output>
        </div>
        <input
          className="slider"
          id="rate-shift"
          type="range"
          min="-10"
          max="10"
          step="1"
          value={adjustment}
          onChange={(e) => setAdjustment(Number(e.target.value))}
        />
        <div className="slider-ends">
          <span>−10%</span>
          <span>0%</span>
          <span>+10%</span>
        </div>
      </section>
      <section className="panel scenario-result" aria-live="polite">
        <div className="eyebrow">
          <Calculator size={15} /> Scenario estimate
        </div>
        <h2>{dateLabel(month.month)}</h2>
        <p>
          {market} · {days}-day month
        </p>
        {valid ? (
          <>
            <div className="total-label">Estimated room revenue</div>
            <div className="revenue">{money(revenue)}</div>
            <div className="result-change">
              {revenue >= base ? '+' : '−'}
              {money(Math.abs(revenue - base))} vs. base rate
            </div>
            <dl>
              <div>
                <dt>Adjusted nightly rate</dt>
                <dd>{moneyExact(newRate)}</dd>
              </div>
              <div>
                <dt>Occupied room nights</dt>
                <dd>{Math.round(roomNights).toLocaleString('en-US')}</dd>
              </div>
              <div>
                <dt>Revenue at base rate</dt>
                <dd>{money(base)}</dd>
              </div>
            </dl>
            <p className="scenario-note">
              Occupancy stays fixed as you change the rate. This gross room revenue estimate
              excludes taxes, fees, and costs.
            </p>
          </>
        ) : (
          <p className="input-error" role="alert">
            Enter 1–10,000 whole rooms, occupancy from 0–100%, and a nightly rate from
            $0.01–$10,000.
          </p>
        )}
      </section>
    </div>
  );
}
