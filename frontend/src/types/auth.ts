export interface User {
  id: string;
  email: string;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface WatchlistItem {
  id: string;
  symbol: string;
  added_at: string;
}

export type AlertMetric = "price" | "rsi" | "macd_histogram";
export type AlertOperator = "gt" | "lt";

export interface AlertItem {
  id: string;
  symbol: string;
  metric: AlertMetric;
  operator: AlertOperator;
  threshold: number;
  active: boolean;
  triggered_at: string | null;
  created_at: string;
}

export interface CreateAlertPayload {
  symbol: string;
  metric: AlertMetric;
  operator: AlertOperator;
  threshold: number;
}
