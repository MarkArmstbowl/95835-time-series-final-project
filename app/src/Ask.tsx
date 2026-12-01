import { useState } from 'react';
import { ArrowRight, ChartColumn, MessageCircle } from 'lucide-react';
import { change, dateLabel, moneyExact, percent } from './format';
import type { Metric, Month, Score } from './types';

const questions = {
  occupancy: 'Which month has the highest occupancy?',
  adr: 'When is the room rate highest?',
  width: 'Which occupancy forecast has the widest range?',
  comparison: 'How does my selected month compare with last year?',
  accuracy: 'How closely did the forecasts match actual results?',
} as const;
type Question = keyof typeof questions;

interface AskProps {
  months: Month[];
  index: number;
  market: string;
  scores?: Record<Metric, Score>;
  openMonth: (index: number, metric: Metric) => void;
  openEvidence: () => void;
}

export function Ask({ months, index, market, scores, openMonth, openEvidence }: AskProps) {
  const [question, setQuestion] = useState<Question>('occupancy');
  const metric = question === 'adr' ? 'adr' : 'occupancy';
  const value = (month: Month) =>
    question === 'width' ? month.occupancy.upper - month.occupancy.lower : month[metric].value;
  const peak = Math.max(...months.map(value));
  const matches = months.filter((month) => Math.abs(value(month) - peak) < 1e-10);
  const isPeakQuestion = ['adr', 'occupancy', 'width'].includes(question);
  const result = isPeakQuestion ? matches[0] : months[index];
  const selected = result[metric];

  let number = percent(selected.value);
  let caption = 'forecast occupancy';
  let answer = 'The same month last year recorded ' + percent(selected.lastYear) + ' occupancy.';
  if (question === 'adr') {
    number = moneyExact(selected.value);
    caption = 'forecast daily room rate';
    answer =
      'The nominal ' +
      Math.round(selected.level * 100) +
      '% prediction range is ' +
      moneyExact(selected.lower) +
      ' to ' +
      moneyExact(selected.upper) +
      ' per occupied room night.';
  } else if (question === 'width') {
    number = ((selected.upper - selected.lower) * 100).toFixed(1) + ' pp';
    caption = 'width of the occupancy prediction range';
    answer =
      'The bounds run from ' +
      percent(selected.lower) +
      ' to ' +
      percent(selected.upper) +
      ' around a forecast of ' +
      percent(selected.value) +
      '.';
  } else if (question === 'comparison') {
    number = change('occupancy', selected.value - selected.lastYear);
    caption = 'occupancy change from last year';
    answer =
      'Forecast occupancy is ' +
      percent(selected.value) +
      ' versus ' +
      percent(selected.lastYear) +
      ' a year earlier. The room rate is ' +
      moneyExact(result.adr.value) +
      ' (' +
      change('adr', result.adr.value - result.adr.lastYear) +
      ' year over year).';
  } else if (question === 'accuracy' && scores) {
    number = scores.occupancy.mae.toFixed(2) + ' pp';
    caption = 'average occupancy miss across ' + scores.occupancy.origins + ' historical cutoffs';
    answer =
      'Repeating last year missed by ' +
      scores.occupancy.baseline.toFixed(2) +
      ' percentage points on average. For room rates the selected model missed by ' +
      moneyExact(scores.adr.mae) +
      ', versus ' +
      moneyExact(scores.adr.baseline) +
      ' for the benchmark.';
  }

  return (
    <div className="work-layout ask-layout">
      <section className="panel work-panel">
        <div className="eyebrow">
          <MessageCircle size={15} /> Guided questions
        </div>
        <h2>Explore the outlook</h2>
        <p>
          Choose a question about {market}. The figures come directly from the forecast and backtest
          tables.
        </p>
        <div className="questions">
          {(Object.keys(questions) as Question[])
            .filter((q) => q !== 'accuracy' || scores)
            .map((q) => (
              <button key={q} aria-pressed={question === q} onClick={() => setQuestion(q)}>
                {q === 'comparison'
                  ? 'How does ' + dateLabel(months[index].month) + ' compare with last year?'
                  : questions[q]}
                <ArrowRight size={16} />
              </button>
            ))}
        </div>
      </section>
      <section className="panel work-panel answer" aria-live="polite">
        <div className="eyebrow">
          <ChartColumn size={15} /> {market}
        </div>
        <h2>{question === 'accuracy' ? 'Historical accuracy' : dateLabel(result.month)}</h2>
        <div className="ask-stat">{number}</div>
        <div className="ask-caption">{caption}</div>
        <p className="answer-body">{answer}</p>
        {isPeakQuestion && matches.length > 1 && (
          <p>
            Months tied at this value:{' '}
            {matches.map((m) => dateLabel(m.month, 'compact')).join(', ')}.
          </p>
        )}
        <button
          className="primary"
          onClick={
            question === 'accuracy' ? openEvidence : () => openMonth(months.indexOf(result), metric)
          }
        >
          {question === 'accuracy' ? 'Explore the backtests' : 'View in outlook'}{' '}
          <ArrowRight size={16} />
        </button>
      </section>
    </div>
  );
}
