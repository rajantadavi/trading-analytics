/**
 * Chart store — holds ephemeral UI state for the chart view.
 *
 * Not persisted — resets to defaults on each page load.
 */

import { create } from "zustand";

import type { Interval } from '@/types/market';

interface ChartState {
  /** Currently viewed symbol (e.g. "AAPL") */
  activeSymbol: string;
  /** Chart timeframe */
  timeframe: Interval;
  /** Which indicator panels are visible */
  enabledIndicators: Set<string>;
  /** Article ID highlighted from news marker click */
  highlightedArticleId: string | null;

  setActiveSymbol: (symbol: string) => void;
  setTimeframe: (tf: Interval) => void;
  toggleIndicator: (type: string) => void;
  setHighlightedArticle: (id: string | null) => void;
}

export const useChartStore = create<ChartState>()((set) => ({
  activeSymbol: "AAPL",
  timeframe: "5min",
  enabledIndicators: new Set(["rsi", "macd", "sma"]),
  highlightedArticleId: null,

  setActiveSymbol: (symbol) => set({ activeSymbol: symbol.toUpperCase() }),
  setTimeframe: (tf) => set({ timeframe: tf }),

  toggleIndicator: (type) =>
    set((state) => {
      const next = new Set(state.enabledIndicators);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return { enabledIndicators: next };
    }),

  setHighlightedArticle: (id) => set({ highlightedArticleId: id }),
}));
