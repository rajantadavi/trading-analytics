"use client";

/**
 * CandlestickChart
 *
 * Main TradingView Lightweight Charts instance.
 * - Renders OHLCV data as candlesticks
 * - Exposes the chart and series refs so child components (IndicatorOverlay,
 *   NewsMarkers) can add series/markers to the same chart instance
 * - Accepts a live quote update via `liveBar` prop to update the last candle
 *   in real-time without a full re-render
 */

import {
  IChartApi,
  ISeriesApi,
  CandlestickData,
  createChart,
  ColorType,
  CrosshairMode,
  UTCTimestamp,
} from "lightweight-charts";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

import type { LiveQuote } from "@/hooks/useWebSocket";
import type { OHLCVBar } from "@/types/market";

interface CandlestickChartProps {
  bars: OHLCVBar[];
  liveQuote?: LiveQuote | null;
  height?: number;
}

export interface ChartHandle {
  chart: IChartApi | null;
  series: ISeriesApi<"Candlestick"> | null;
}

export const CandlestickChart = forwardRef<ChartHandle, CandlestickChartProps>(
  function CandlestickChart({ bars, liveQuote, height = 380 }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

    // Expose the chart and series instances to parent via ref
    useImperativeHandle(ref, () => ({
      get chart() {
        return chartRef.current;
      },
      get series() {
        return seriesRef.current;
      },
    }));

    // ── Create chart on mount ─────────────────────────────────────────────────
    useEffect(() => {
      if (!containerRef.current) return;

      const chart = createChart(containerRef.current, {
        width: containerRef.current.clientWidth,
        height,
        layout: {
          background: { type: ColorType.Solid, color: "#131722" },
          textColor: "#94a3b8",
        },
        grid: {
          vertLines: { color: "#1e2130" },
          horzLines: { color: "#1e2130" },
        },
        crosshair: { mode: CrosshairMode.Normal },
        rightPriceScale: { borderColor: "#2d3748" },
        timeScale: { borderColor: "#2d3748", timeVisible: true },
      });

      const series = chart.addCandlestickSeries({
        upColor: "#26a69a",
        downColor: "#ef5350",
        borderUpColor: "#26a69a",
        borderDownColor: "#ef5350",
        wickUpColor: "#26a69a",
        wickDownColor: "#ef5350",
      });

      chartRef.current = chart;
      seriesRef.current = series;

      // Resize handler
      const observer = new ResizeObserver(() => {
        chart.applyOptions({ width: containerRef.current!.clientWidth });
      });
      observer.observe(containerRef.current);

      return () => {
        observer.disconnect();
        chart.remove();
        chartRef.current = null;
        seriesRef.current = null;
      };
      // height is a stable prop; don't re-create on every render
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ── Load OHLCV data ───────────────────────────────────────────────────────
    useEffect(() => {
      if (!seriesRef.current || bars.length === 0) return;

      const mapped: CandlestickData[] = bars.map((b) => ({
        time: b.time as UTCTimestamp,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      }));

      seriesRef.current.setData(mapped);
      chartRef.current?.timeScale().fitContent();
    }, [bars]);

    // ── Apply live quote update to the last candle ────────────────────────────
    useEffect(() => {
      if (!liveQuote || !seriesRef.current) return;

      // Merge the incoming price into the last bar so the chart stays live
      seriesRef.current.update({
        time: liveQuote.time as UTCTimestamp,
        open: liveQuote.price,  // approximate; we only have the last price
        high: liveQuote.price,
        low: liveQuote.price,
        close: liveQuote.price,
      });
    }, [liveQuote]);

    return (
      <div
        ref={containerRef}
        style={{ height }}
        className="w-full rounded-lg overflow-hidden border border-slate-700"
      />
    );
  }
);
