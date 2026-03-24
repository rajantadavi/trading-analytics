"use client";

/**
 * IndicatorOverlay
 *
 * Adds Moving Average line series directly onto the *same* chart instance as
 * the candlestick chart.  Receives the IChartApi instance via prop so it can
 * call addLineSeries() without creating a second chart.
 *
 * Each MA period gets a distinct colour so they are visually distinguishable.
 */

import { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import { useEffect, useRef } from "react";

import type { MAPoint } from "@/types/indicators";

interface IndicatorOverlayProps {
  chart: IChartApi | null;
  sma?: Record<string, MAPoint[]>;
  ema?: Record<string, MAPoint[]>;
}

// Colour assignments for MA periods — consistent regardless of order
const SMA_COLORS: Record<string, string> = {
  "20": "#f59e0b",   // amber
  "50": "#3b82f6",   // blue
  "200": "#a855f7",  // purple
};

const EMA_COLORS: Record<string, string> = {
  "12": "#10b981",   // emerald
  "26": "#ec4899",   // pink
};

export function IndicatorOverlay({ chart, sma, ema }: IndicatorOverlayProps) {
  // Track line series by key so we can remove+recreate when data changes
  const seriesMap = useRef<Map<string, ISeriesApi<"Line">>>(new Map());

  useEffect(() => {
    if (!chart) return;

    // Remove all existing MA series before redrawing (avoids duplicate series
    // when the symbol or timeframe changes)
    seriesMap.current.forEach((s) => chart.removeSeries(s));
    seriesMap.current.clear();

    // ── SMA series ───────────────────────────────────────────────────────────
    if (sma) {
      Object.entries(sma).forEach(([period, points]) => {
        if (!points.length) return;
        const series = chart.addLineSeries({
          color: SMA_COLORS[period] ?? "#94a3b8",
          lineWidth: 1,
          title: `SMA ${period}`,
          priceLineVisible: false,
          lastValueVisible: true,
        });
        series.setData(
          points.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
        );
        seriesMap.current.set(`sma-${period}`, series);
      });
    }

    // ── EMA series ───────────────────────────────────────────────────────────
    if (ema) {
      Object.entries(ema).forEach(([period, points]) => {
        if (!points.length) return;
        const series = chart.addLineSeries({
          color: EMA_COLORS[period] ?? "#94a3b8",
          lineWidth: 1,
          lineStyle: 1, // dashed
          title: `EMA ${period}`,
          priceLineVisible: false,
          lastValueVisible: true,
        });
        series.setData(
          points.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
        );
        seriesMap.current.set(`ema-${period}`, series);
      });
    }

    return () => {
      // Cleanup on unmount
      seriesMap.current.forEach((s) => {
        try {
          chart.removeSeries(s);
        } catch {
          // Series may already be gone if the chart was destroyed
        }
      });
      seriesMap.current.clear();
    };
  }, [chart, sma, ema]);

  // This component renders nothing itself — all drawing is via the chart API
  return null;
}
