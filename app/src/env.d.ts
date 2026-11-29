/// <reference types="vite/client" />
declare module 'virtual:peakplan-data' {
  const value: import('./types').MarketData;
  export default value;
}
