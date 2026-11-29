import { useEffect, useSyncExternalStore } from 'react';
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
import { Accuracy, Ask } from './Evidence';
import { Outlook } from './Outlook';
import { Scenario } from './Scenario';
import { dataSource, dateLabel, markets } from './format';
import type { Page, Region } from './types';
import './style.css';

const views = {
  outlook: { label: 'Outlook', title: 'Market', emphasis: 'outlook', icon: CalendarDays },
  scenario: { label: 'What-if', title: 'What-if', emphasis: 'planner', icon: SlidersHorizontal },
  accuracy: { label: 'Accuracy', title: 'Forecast', emphasis: 'accuracy', icon: ChartColumn },
  ask: { label: 'Ask PeakPlan', title: 'Ask', emphasis: 'PeakPlan', icon: CircleHelp },
} as const;
function subscribeHash(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}
function route(page: Page, region: Region, month: string) {
  return '#' + new URLSearchParams({ page, market: region, month }).toString();
}
function App() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash);
  const params = new URLSearchParams(hash.slice(1));
  const pageValue = params.get('page') ?? '';
  const regionValue = params.get('market') ?? '';
  const page = Object.hasOwn(views, pageValue) ? (pageValue as Page) : 'outlook';
  const region = Object.hasOwn(markets, regionValue) ? (regionValue as Region) : 'downtown';
  const months = dataset.markets[region];
  const index = Math.max(
    0,
    months.findIndex((m) => m.month === params.get('month')),
  );
  const selected = months[index].month;
  const navigate = (p: Page, i = index, r = region) => {
    window.location.hash = route(p, r, months[i].month);
  };
  const select = (i: number) => navigate(page, i);
  const view = views[page];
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
          <a
            className="brand"
            href={route('outlook', region, selected)}
            aria-label="PeakPlan outlook"
          >
            <span className="brand-mark">
              <MountainSnow size={24} strokeWidth={1.8} />
            </span>
            PeakPlan
          </a>
          <nav aria-label="Main navigation">
            {(Object.keys(views) as Page[]).map((p) => {
              const Icon = views[p].icon;
              return (
                <a
                  key={p}
                  href={route(p, region, selected)}
                  aria-current={page === p ? 'page' : undefined}
                >
                  <Icon size={16} aria-hidden="true" />
                  {views[p].label}
                </a>
              );
            })}
          </nav>
          <label className="market-select">
            <MapPin size={16} />
            <span className="sr-only">Market</span>
            <select
              value={region}
              onChange={(e) => navigate(page, index, e.target.value as Region)}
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
        <section className="hero" aria-labelledby="page-title">
          <div className="hero-photo" aria-hidden="true" />
          <div className="hero-shade" aria-hidden="true" />
          <div className="hero-copy">
            <div className="hero-location">
              <span /> Las Vegas hotel markets
            </div>
            <h1 id="page-title">
              {view.title} <em>{view.emphasis}</em>
            </h1>
            <div className="hero-meta">
              <span>
                <CalendarDays size={14} />
                {dateLabel(months[0].month, 'compact')} –{' '}
                {dateLabel(months.at(-1)!.month, 'compact')}
              </span>
              <i />
              <a href={route('accuracy', region, selected)}>
                {dataset.final ? 'Selected forecast' : 'Candidate forecast preview'}
              </a>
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
              openScenario={() => navigate('scenario')}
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
          {page === 'accuracy' && <Accuracy region={region} months={months} />}
          {page === 'ask' && (
            <Ask
              months={months}
              index={index}
              market={markets[region]}
              openMonth={(i) => navigate('outlook', i)}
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
