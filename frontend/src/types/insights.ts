export type InsightSeverity = "info" | "warning" | "highlight";

export interface Insight {
  category: string;
  observation: string;
  severity: InsightSeverity;
}

export interface InsightResponse {
  symbol: string;
  insights: Insight[];
}
