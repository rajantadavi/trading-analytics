"use client";

/**
 * MACDPanel
 *
 * Separate chart for MACD visualisation:
 *   - MACD line (blue)
 *   - Signal line (orange)
 *   - Histogram (green positive / red negative)
 *
 * Time scale is synchronised with the main chart instance.
 */

import {
  createChart,
  ColorType,
  CrosshairMode,
  IChartApi,
  UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef } from "react";

import type { MACDPoint } from "@/types/indicators";

interface MACDPanelProps {
  macd: MACDPoint[];
  mainChart?: IChartApi | null;
  height?: number;
}

export function MACDPanel({ macd, mainChart, height = 120 }: MACDPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const macdSeriesRef = useRef<ReturnType<IChartApi['addLineSeries']> | null>(null);
  const signalSeriesRef = useRef<ReturnType<IChartApi['addLineSeries']> | null>(null);
  const histSeriesRef = useRef<ReturnType<IChartApi['addHistogramSeries']> | null>(null);
  const isSyncing = useRef(false);

  // ── Create chart ─────────────────────────────────────────────────────────────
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

    // MACD line
    macdSeriesRef.current = chart.addLineSeries({ color: "#3b82f6", lineWidth: 1, title: "MACD" });
    // Signal line
    signalSeriesRef.current = chart.addLineSeries({ color: "#f59e0b", lineWidth: 1, title: "Signal" });
    // Histogram
    histSeriesRef.current = chart.addHistogramSeries({
      title: "Histogram",
      priceLineVisible: false,
      lastValueVisible: false,
    });

    chartRef.current = chart;

    const observer = new ResizeObserver(() => {
      chart.applyOptions({ width: containerRef.current!.clientWidth });
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
      macdSeriesRef.current = null;
      signalSeriesRef.current = null;
      histSeriesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Load MACD data ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (
      !chartRef.current ||
      !macdSeriesRef.current ||
      !signalSeriesRef.current ||
      !histSeriesRef.current ||
      macd.length === 0
    )
      return;

    macdSeriesRef.current.setData(
      macd.map((p) => ({ time: p.time as UTCTimestamp, value: p.macd }))
    );

    signalSeriesRef.current.setData(
      macd.map((p) => ({ time: p.time as UTCTimestamp, value: p.signal }))
    );

    histSeriesRef.current.setData(
      macd.map((p) => ({
        time: p.time as UTCTimestamp,
        value: p.histogram,
        color: p.histogram >= 0 ? "#26a69a" : "#ef5350",
      }))
    );

    chartRef.current.timeScale().fitContent();
  }, [macd]);

  // ── Time scale sync ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!mainChart || !chartRef.current) return;

    const macdChart = chartRef.current;
    const mainTs = mainChart.timeScale();
    const macdTs = macdChart.timeScale();

    const onMainChange = (range: unknown) => {
      if (isSyncing.current) return;
      isSyncing.current = true;
      try {
        macdTs.setVisibleLogicalRange(range as { from: number; to: number });
      } finally {
        isSyncing.current = false;
      }
    };

    const onMacdChange = (range: unknown) => {
      if (isSyncing.current) return;
      isSyncing.current = true;
      try {
        mainTs.setVisibleLogicalRange(range as { from: number; to: number });
      } finally {
        isSyncing.current = false;
      }
    };

    mainTs.subscribeVisibleLogicalRangeChange(onMainChange);
    macdTs.subscribeVisibleLogicalRangeChange(onMacdChange);

    return () => {
      mainTs.unsubscribeVisibleLogicalRangeChange(onMainChange);
      macdTs.unsubscribeVisibleLogicalRangeChange(onMacdChange);
    };
  }, [mainChart]);

  return (
    <div className="w-full">
      <p className="px-2 py-1 text-xs font-semibold text-slate-400">
        MACD (12 / 26 / 9)
      </p>
      <div
        ref={containerRef}
        style={{ height }}
        className="w-full overflow-hidden rounded-lg border border-slate-700"
      />
    </div>
  );
}
