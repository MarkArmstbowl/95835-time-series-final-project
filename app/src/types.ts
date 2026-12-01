export type Region = 'downtown' | 'strip' | 'overall';
export type Metric = 'occupancy' | 'adr';
export type Band = 'busy' | 'normal' | 'slow';
export type Page = 'outlook' | 'scenario' | 'accuracy' | 'ask';
export interface Estimate {
  value: number;
  lower: number;
  upper: number;
  lastYear: number;
  model: string;
  window: string;
  level: number;
}
export interface Month {
  month: string;
  occupancy: Estimate;
  adr: Estimate;
  band: Band;
}
export interface HistoryPoint {
  month: string;
  occupancy: number;
  adr: number;
}
export interface BacktestPoint {
  month: string;
  value: number;
  actual: number;
  baseline: number;
  lower: number;
  upper: number;
}
export interface BacktestFold {
  origin: string;
  points: BacktestPoint[];
}
export interface Score {
  mae: number;
  baseline: number;
  coverage: number;
  origins: number;
  count: number;
  start: string;
  end: string;
}
export interface MarketData {
  origin: string;
  final: boolean;
  markets: Record<Region, Month[]>;
  history: Record<Region, HistoryPoint[]>;
  backtests: Record<Region, Record<Metric, BacktestFold[]>> | null;
  accuracy: Record<Region, Record<Metric, Score>> | null;
}
