import { useState } from 'react';
import { ArrowRight, BookOpen, ChartColumn, Clock3, MessageCircle, TrendingUp } from 'lucide-react';
import dataset from 'virtual:peakplan-data';
import {
  change,
  dateLabel,
  markets,
  metricNames,
  modelName,
  moneyExact,
  percent,
  show,
} from './format';
import type { Metric, Month, Region } from './types';

export function Accuracy({ region, months }: { region: Region; months: Month[] }) {
  const scores = dataset.accuracy?.[region];
  return (
    <div className="work-layout">
      <section className="panel work-panel">
        <div className="eyebrow">
          <ChartColumn size={15} /> Historical evaluation
        </div>
        <h2>Forecast performance</h2>
        {scores ? (
          <div className="score-grid">
            {(['occupancy', 'adr'] as const).map((metric) => {
              const s = scores[metric];
              const error = (n: number) =>
                metric === 'occupancy' ? n.toFixed(1) + ' pp' : moneyExact(n);
              return (
                <div className="score" key={metric}>
                  <h3>{metricNames[metric]}</h3>
                  <strong>{error(s.mae)}</strong>
                  <p>Mean absolute error</p>
                  <dl>
                    <div>
                      <dt>Repeat last year</dt>
                      <dd>{error(s.baseline)}</dd>
                    </div>
                    <div>
                      <dt>Inside forecast range</dt>
                      <dd>{s.coverage.toFixed(1)}%</dd>
                    </div>
                    <div>
                      <dt>Test cutoffs</dt>
                      <dd>{s.origins}</dd>
                    </div>
                    <div>
                      <dt>Forecast–actual pairs</dt>
                      <dd>{s.count}</dd>
                    </div>
                  </dl>
                  <p>
                    {dateLabel(s.start, 'compact')} – {dateLabel(s.end, 'compact')}. Occupancy error
                    is measured in percentage points.
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="pending">
            <Clock3 size={26} />
            <h3>Backtest results pending</h3>
            <p>
              Historical accuracy for {markets[region]} will appear here after model evaluation. The
              plan tests 12-month forecasts from four historical cutoffs against the observed months
              that followed.
            </p>
          </div>
        )}
        <h3 className="subhead">How to read the comparison</h3>
        <p>
          Mean absolute error is the average size of a miss. The benchmark uses the same month’s
          value one year earlier. A smaller error means closer historical forecasts.
        </p>
      </section>
      <section className="panel work-panel context">
        <div className="eyebrow">
          <BookOpen size={15} /> Forecast basis
        </div>
        <h2>{markets[region]}</h2>
        <p>Monthly hotel market estimates from the Las Vegas Convention and Visitors Authority.</p>
        <dl>
          <div>
            <dt>History through</dt>
            <dd>{dateLabel(dataset.origin, 'compact')}</dd>
          </div>
          {(['occupancy', 'adr'] as const).map((key) => (
            <div key={key}>
              <dt>{metricNames[key]}</dt>
              <dd>
                {modelName(months[0][key].model)}
                <small>{windowLabel(months[0][key].window)}</small>
              </dd>
            </div>
          ))}
          <div>
            <dt>Selection status</dt>
            <dd>{dataset.final ? 'Selected models' : 'Candidate preview'}</dd>
          </div>
        </dl>
        <p className="helper">
          Prediction ranges describe possible future values. Historical errors measure how
          accurately earlier forecasts matched observed results.
        </p>
      </section>
    </div>
  );
}
function windowLabel(value: string) {
  if (value === 'since_2022') return 'History since January 2022';
  if (value === 'all_history') return 'All available history';
  return value;
}
const questions = [
  'Which month has the highest occupancy?',
  'When is the room rate highest?',
  'Which occupancy forecast has the widest range?',
  'How does this month compare with last year?',
];
interface AskProps {
  months: Month[];
  index: number;
  market: string;
  openMonth: (index: number) => void;
}
export function Ask({ months, index, market, openMonth }: AskProps) {
  const [question, setQuestion] = useState(0);
  const metric: Metric = question === 1 ? 'adr' : 'occupancy';
  const score = (m: Month) =>
    question === 2 ? m.occupancy.upper - m.occupancy.lower : m[metric].value;
  const best =
    question === 3 ? months[index] : months.reduce((a, b) => (score(b) > score(a) ? b : a));
  const matches =
    question === 3 ? [best] : months.filter((m) => Math.abs(score(m) - score(best)) < 1e-10);
  const est = best[metric];
  const tied =
    matches.length > 1
      ? 'All tied months: ' + matches.map((m) => dateLabel(m.month, 'compact')).join(', ') + '.'
      : '';
  const answers = [
    'Forecast market occupancy reaches ' +
      percent(est.value) +
      ', compared with ' +
      percent(est.lastYear) +
      ' in the same month last year.',
    'Forecast market ADR is ' +
      moneyExact(est.value) +
      ' per night. The prediction range is ' +
      moneyExact(est.lower) +
      ' to ' +
      moneyExact(est.upper) +
      '.',
    'The occupancy range spans ' +
      ((est.upper - est.lower) * 100).toFixed(1) +
      ' percentage points, from ' +
      percent(est.lower) +
      ' to ' +
      percent(est.upper) +
      '.',
    'Occupancy is ' +
      show('occupancy', best.occupancy.value) +
      ' (' +
      change('occupancy', best.occupancy.value - best.occupancy.lastYear) +
      ' year over year). ADR is ' +
      moneyExact(best.adr.value) +
      ' (' +
      change('adr', best.adr.value - best.adr.lastYear) +
      ').',
  ];
  return (
    <div className="work-layout">
      <section className="panel work-panel">
        <div className="eyebrow">
          <MessageCircle size={15} /> Guided questions
        </div>
        <h2>Explore the outlook</h2>
        <p>
          Answers use the monthly forecasts for {market}. Your selected month is{' '}
          {dateLabel(months[index].month)}.
        </p>
        <div className="questions">
          {questions.map((q, i) => (
            <button key={q} aria-pressed={question === i} onClick={() => setQuestion(i)}>
              {q}
              <ArrowRight size={16} />
            </button>
          ))}
        </div>
      </section>
      <section className="panel work-panel answer" aria-live="polite">
        <div className="eyebrow">
          <TrendingUp size={15} /> From the forecast
        </div>
        <h2>{dateLabel(best.month)}</h2>
        <p className="answer-body">{answers[question]}</p>
        {tied && <p>{tied}</p>}
        <button className="primary" onClick={() => openMonth(months.indexOf(best))}>
          View in calendar <ArrowRight size={16} />
        </button>
      </section>
    </div>
  );
}
