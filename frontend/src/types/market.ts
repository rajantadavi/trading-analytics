/** OHLCV bar — time is Unix timestamp (seconds), matching TradingView UTCTimestamp */
export interface OHLCVBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OHLCVResponse {
  symbol: string;
  interval: string;
  bars: OHLCVBar[];
}

export type Interval = "1min" | "5min" | "15min" | "30min" | "60min" | "1D";
