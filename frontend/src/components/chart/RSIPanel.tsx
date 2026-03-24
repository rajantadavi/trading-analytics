"use client";

/**
 * RSIPanel
 *
 * Separate TradingView chart instance showing the RSI(14) line.
 * The time scale is synchronised to the main chart via
 * subscribeVisibleLogicalRangeChange so panning/zooming one chart moves the other.
 *
 * Horizontal reference lines at 30 (oversold) and 70 (overbought) are drawn
 * as price lines on the RSI series.
 */

import {
  createChart,
  ColorType,
  CrosshairMode,
  IChartApi,
  UTCTimestamp,
  LineStyle,
} from "lightweight-charts";
import { useEffect, useRef } from "react";

import type { RSIPoint } from "@/types/indicators";

interface RSIPanelProps {
  rsi: RSIPoint[];
  /** Main chart instance for time scale synchronisation */
  mainChart?: IChartApi | null;
  height?: number;
}

export function RSIPanel({ rsi, mainChart, height = 120 }: RSIPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const rsiSeriesRef = useRef<ReturnType<IChartApi['addLineSeries']> | null>(null);
  const isSyncing = useRef(false);

  // ── Create chart ────────────────────────────────────────────────────────────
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
      rightPriceScale: { borderColor: "#2d3748", scaleMargins: { top: 0.1, bottom: 0.1 } },
      timeScale: { borderColor: "#2d3748", timeVisible: true },
    });

    const series = chart.addLineSeries({
      color: "#f59e0b",
      lineWidth: 1,
      title: "RSI 14",
      priceLineVisible: false,
    });

    // Reference lines at 30 and 70
    series.createPriceLine({ price: 70, color: "#ef4444", lineWidth: 1, lineStyle: LineStyle.Dashed, title: "Overbought" });
    series.createPriceLine({ price: 30, color: "#22c55e", lineWidth: 1, lineStyle: LineStyle.Dashed, title: "Oversold" });

    rsiSeriesRef.current = series;
    chartRef.current = chart;

    const observer = new ResizeObserver(() => {
      chart.applyOptions({ width: containerRef.current!.clientWidth });
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
      rsiSeriesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Load RSI data ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!chartRef.current || !rsiSeriesRef.current || rsi.length === 0) return;

    rsiSeriesRef.current.setData(
      rsi.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
    );
    chartRef.current.timeScale().fitContent();
  }, [rsi]);

  // ── Time scale sync with main chart ─────────────────────────────────────────
  useEffect(() => {
    if (!mainChart || !chartRef.current) return;

    const rsiChart = chartRef.current;
    const mainTs = mainChart.timeScale();
    const rsiTs = rsiChart.timeScale();

    const onMainChange = (range: unknown) => {
      if (isSyncing.current) return;
      isSyncing.current = true;
      try {
        rsiTs.setVisibleLogicalRange(range as { from: number; to: number });
      } finally {
        isSyncing.current = false;
      }
    };

    const onRsiChange = (range: unknown) => {
      if (isSyncing.current) return;
      isSyncing.current = true;
      try {
        mainTs.setVisibleLogicalRange(range as { from: number; to: number });
      } finally {
        isSyncing.current = false;
      }
    };

    mainTs.subscribeVisibleLogicalRangeChange(onMainChange);
    rsiTs.subscribeVisibleLogicalRangeChange(onRsiChange);

    return () => {
      mainTs.unsubscribeVisibleLogicalRangeChange(onMainChange);
      rsiTs.unsubscribeVisibleLogicalRangeChange(onRsiChange);
    };
  }, [mainChart]);

  return (
    <div className="w-full">
      <p className="px-2 py-1 text-xs font-semibold text-slate-400">RSI (14)</p>
      <div
        ref={containerRef}
        style={{ height }}
        className="w-full overflow-hidden rounded-lg border border-slate-700"
      />
    </div>
  );
}
