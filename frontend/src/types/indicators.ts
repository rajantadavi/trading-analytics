export interface RSIPoint {
  time: number;
  value: number;
}

export interface MAPoint {
  time: number;
  value: number;
}

export interface MACDPoint {
  time: number;
  macd: number;
  signal: number;
  histogram: number;
}

export interface IndicatorResponse {
  symbol: string;
  interval: string;
  rsi?: RSIPoint[];
  /** Key is the period as a string: "20", "50", "200" */
  sma?: Record<string, MAPoint[]>;
  /** Key is the period as a string: "12", "26" */
  ema?: Record<string, MAPoint[]>;
  macd?: MACDPoint[];
}

export type IndicatorType = "rsi" | "macd" | "sma" | "ema";
