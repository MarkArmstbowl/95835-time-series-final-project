import type { Band, Metric, Region } from './types';

export const markets: Record<Region, string> = {
  downtown: 'Downtown',
  strip: 'The Strip',
  overall: 'Las Vegas overall',
};
export const bands: Record<Band, string> = { busy: 'Busy', normal: 'Typical', slow: 'Slow' };
export const metricNames: Record<Metric, string> = {
  occupancy: 'Occupancy',
  adr: 'Average daily rate',
};
export const dataSource =
  'https://www.lvcva.com/research/reports/post/lvcva-executive-summary-of-southern-nevada-tourism-indicators/';
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
export const money = (n: number) => dollars.format(n);
export const moneyExact = (n: number) => '$' + n.toFixed(2);
export const percent = (n: number) => (n * 100).toFixed(1) + '%';
export const show = (metric: Metric, n: number) =>
  metric === 'occupancy' ? percent(n) : moneyExact(n);
export function dateLabel(month: string, style: 'compact' | 'full' | 'short' = 'full') {
  return new Date(month + '-01T00:00:00Z').toLocaleDateString('en-US', {
    month: style === 'full' ? 'long' : 'short',
    year: style === 'short' ? undefined : 'numeric',
    timeZone: 'UTC',
  });
}
export const yearAgo = (month: string) => String(Number(month.slice(0, 4)) - 1) + month.slice(4);
export function change(metric: Metric, delta: number) {
  const text =
    metric === 'occupancy'
      ? (Math.abs(delta) * 100).toFixed(1) + ' pp'
      : moneyExact(Math.abs(delta));
  const roundedZero = Math.abs(delta) < (metric === 'occupancy' ? 0.0005 : 0.005);
  return (roundedZero ? '' : delta < 0 ? '−' : '+') + text;
}
export const modelName = (id: string) =>
  ({
    seasonal_naive: 'Same month last year',
    naive: 'Last observation',
    ets_level: 'Level ETS',
    ets_seasonal: 'Seasonal ETS',
    ets_damped: 'Damped seasonal ETS',
    arima: 'ARIMA',
    sarima: 'Seasonal ARIMA',
    robust_stl_ets: 'Robust STL + ETS',
    harmonic_ar: 'Harmonic regression + AR',
    seasonal_var: 'Seasonal VAR',
  })[id] ?? id;
