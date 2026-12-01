import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  CalendarDays,
  ChartColumn,
  ChevronDown,
  CircleHelp,
  Database,
  ExternalLink,
  MapPin,
  MountainSnow,
  SlidersHorizontal,
} from 'lucide-react';
import dataset from 'virtual:peakplan-data';
import { Accuracy } from './Accuracy';
import { Ask } from './Ask';
import { Outlook } from './Outlook';
import { Scenario } from './Scenario';
import { dataSource, dateLabel, markets } from './format';
import type { Metric, Page, Region } from './types';
import './style.css';

const views = {
  outlook: { label: 'Outlook', title: 'Market', emphasis: 'outlook', icon: CalendarDays },
  scenario: { label: 'What-if', title: 'What-if', emphasis: 'planner', icon: SlidersHorizontal },
  accuracy: { label: 'Accuracy', title: 'Forecast', emphasis: 'accuracy', icon: ChartColumn },
  ask: { label: 'Ask PeakPlan', title: 'Ask', emphasis: 'PeakPlan', icon: CircleHelp },
} as const;
function App() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const params = new URLSearchParams(hash.slice(1));
  const pageValue = params.get('page') ?? '';
  const regionValue = params.get('market') ?? '';
  const page = Object.hasOwn(views, pageValue) ? (pageValue as Page) : 'outlook';
  const region = Object.hasOwn(markets, regionValue) ? (regionValue as Region) : 'downtown';
  const metric: Metric = params.get('metric') === 'adr' ? 'adr' : 'occupancy';
  const cutoff = params.get('cutoff');
  const months = dataset.markets[region];
  const index = Math.max(
    0,
    months.findIndex((m) => m.month === params.get('month')),
  );
  const selected = months[index].month;
  function href(
    next: Page,
    changes: { market?: Region; month?: string; metric?: Metric; cutoff?: string } = {},
  ) {
    const target = new URLSearchParams({
      page: next,
      market: changes.market ?? region,
      month: changes.month ?? selected,
      metric: changes.metric ?? metric,
    });
    const requestedCutoff = changes.cutoff ?? cutoff;
    if (next === 'accuracy' && requestedCutoff) target.set('cutoff', requestedCutoff);
    return '#' + target.toString();
  }
  function go(target: string) {
    window.location.hash = target;
    // A second control can change before the browser delivers its hashchange event.
    setHash(window.location.hash);
  }
  const select = (i: number) => {
    go(href(page, { month: months[i].month }));
  };
  const onMetric = (m: Metric) => {
    go(href(page, { metric: m }));
  };
  const view = views[page];
  const score = dataset.accuracy?.[region][metric];
  const dates =
    page === 'accuracy' && score
      ? [score.start, score.end]
      : [months[0].month, months.at(-1)!.month];
  useEffect(() => {
    document.title = 'PeakPlan · ' + view.label + ' · ' + markets[region];
  }, [view, region]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [page]);
  return (
    <>
      <a
        href="#workspace"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('workspace')?.focus();
        }}
      >
        Skip to forecast
      </a>
      <header className="mast">
        <div className="mast-inner">
          <a className="brand" href={href('outlook')} aria-label="PeakPlan outlook">
            <span className="brand-mark">
              <MountainSnow size={24} strokeWidth={1.8} />
            </span>
            PeakPlan
          </a>
          <nav aria-label="Main navigation">
            {(Object.keys(views) as Page[]).map((p) => {
              const Icon = views[p].icon;
              return (
                <a key={p} href={href(p)} aria-current={page === p ? 'page' : undefined}>
                  <Icon size={16} aria-hidden="true" />
                  {views[p].label}
                </a>
              );
            })}
          </nav>
          <label className="market-select">
            <MapPin size={16} />
            <select
              aria-label="Market"
              value={region}
              onChange={(e) => {
                go(href(page, { market: e.target.value as Region }));
              }}
            >
              {(Object.keys(markets) as Region[]).map((r) => (
                <option key={r} value={r}>
                  {markets[r]}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>
        </div>
      </header>
      <main id="workspace" className="shell" tabIndex={-1}>
        <section
          className={'hero' + (page === 'outlook' ? '' : ' hero-compact')}
          aria-labelledby="page-title"
        >
          <div className="hero-photo" aria-hidden="true" />
          <div className="hero-shade" aria-hidden="true" />
          <div className="hero-copy">
            <div className="hero-location">
              <span />{' '}
              {region === 'overall' ? 'Las Vegas overall' : 'Las Vegas · ' + markets[region]}
            </div>
            <h1 id="page-title">
              {view.title} <em>{view.emphasis}</em>
            </h1>
            <div className="hero-meta">
              <span>
                <CalendarDays size={14} />
                {dateLabel(dates[0], 'compact')} – {dateLabel(dates[1], 'compact')}
              </span>
              <i />
              {page === 'accuracy' && score ? (
                <span>{score.origins} historical cutoffs</span>
              ) : (
                <a href={href('accuracy')}>
                  {dataset.final ? 'View backtest evidence' : 'Candidate forecast preview'}
                </a>
              )}
            </div>
          </div>
          <span className="hero-caption">Las Vegas, Nevada</span>
        </section>
        <div className="view" key={page}>
          {page === 'outlook' && (
            <Outlook
              months={months}
              index={index}
              select={select}
              market={markets[region]}
              region={region}
              metric={metric}
              onMetric={onMetric}
              openScenario={() => {
                go(href('scenario'));
              }}
            />
          )}
          {page === 'scenario' && (
            <Scenario
              months={months}
              month={months[index]}
              index={index}
              select={select}
              market={markets[region]}
            />
          )}
          {page === 'accuracy' && (
            <Accuracy
              region={region}
              months={months}
              metric={metric}
              onMetric={onMetric}
              cutoff={cutoff}
              onCutoff={(value) => {
                go(href('accuracy', { cutoff: value }));
              }}
            />
          )}
          {page === 'ask' && (
            <Ask
              months={months}
              index={index}
              market={markets[region]}
              scores={dataset.accuracy?.[region]}
              openEvidence={() => {
                go(href('accuracy', { metric: 'occupancy' }));
              }}
              openMonth={(i, m) => {
                go(href('outlook', { month: months[i].month, metric: m }));
              }}
            />
          )}
        </div>
        <footer>
          <span>
            <Database size={14} /> LVCVA data through {dateLabel(dataset.origin, 'compact')}
          </span>
          <a href={dataSource} target="_blank" rel="noreferrer">
            Source reports <ExternalLink size={13} />
          </a>
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
