"use client";

import { useQuery } from "@tanstack/react-query";
import { Wifi, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AlertsPanel } from "@/components/alerts/AlertsPanel";
import { CandlestickChart, type ChartHandle } from "@/components/chart/CandlestickChart";
import { IndicatorOverlay } from "@/components/chart/IndicatorOverlay";
import { MACDPanel } from "@/components/chart/MACDPanel";
import { NewsMarkers } from "@/components/chart/NewsMarkers";
import { RSIPanel } from "@/components/chart/RSIPanel";
import { InsightsPanel } from "@/components/insights/InsightsPanel";
import { NewsPanel } from "@/components/news/NewsPanel";
import { Watchlist } from "@/components/watchlist/Watchlist";
import { useChart } from "@/hooks/useChart";
import { useWebSocket } from "@/hooks/useWebSocket";
import apiClient from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import { useChartStore } from "@/store/chartStore";
import type { NewsResponse } from "@/types/news";

const INTERVALS = ["1min", "5min", "15min", "30min", "60min", "1D"] as const;

const INDICATOR_LABELS: { key: string; label: string }[] = [
  { key: "rsi", label: "RSI" },
  { key: "macd", label: "MACD" },
  { key: "sma", label: "SMA" },
  { key: "ema", label: "EMA" },
];

export default function DashboardPage() {
  const router = useRouter();
  const { accessToken } = useAuthStore();

  // Auth guard
  useEffect(() => {
    if (!accessToken) router.replace("/login");
  }, [accessToken, router]);

  const {
    activeSymbol,
    setActiveSymbol,
    timeframe,
    setTimeframe,
    enabledIndicators,
    toggleIndicator,
    highlightedArticleId,
    setHighlightedArticle,
  } = useChartStore();

  const [symbolInput, setSymbolInput] = useState(activeSymbol);

  const chartRef = useRef<ChartHandle>(null);
  // Trigger a re-render after the chart mounts so overlay children receive the IChartApi ref
  const [chartMounted, setChartMounted] = useState(false);

  useEffect(() => {
    // One-tick delay lets CandlestickChart's own useEffect run first (createChart)
    const id = setTimeout(() => setChartMounted(true), 0);
    return () => clearTimeout(id);
  }, []);

  // useChart reads activeSymbol + timeframe from chartStore internally
  const { ohlcvData, indicatorData, isLoading } = useChart();
  const { latestQuote, isConnected } = useWebSocket(activeSymbol);

  // News for markers (stale 900 s to match backend cache)
  const { data: newsData } = useQuery<NewsResponse>({
    queryKey: ["news", activeSymbol],
    queryFn: async () => {
      const { data } = await apiClient.get<NewsResponse>(`/news/${activeSymbol}`);
      return data;
    },
    staleTime: 900_000,
  });

  // Keep toolbar input in sync when watchlist row is clicked
  useEffect(() => {
    setSymbolInput(activeSymbol);
  }, [activeSymbol]);

  function handleSymbolSearch(e: React.FormEvent) {
    e.preventDefault();
    const s = symbolInput.trim().toUpperCase();
    if (s) setActiveSymbol(s);
  }

  if (!accessToken) return null;

  // Only readable after chartMounted state flip; gates overlay/marker children
  const mainChart = chartMounted ? (chartRef.current?.chart ?? null) : null;
  const mainSeries = chartMounted ? (chartRef.current?.series ?? null) : null;

  return (
    <div className="flex flex-col h-screen bg-[#131722] text-slate-200 overflow-hidden">
      {/* ── Top bar ─────────────────────────────────────────── */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-slate-700 bg-[#1a1f2e] shrink-0">
        <span className="font-semibold text-sm text-slate-300 tracking-tight">
          Trading Analytics
        </span>

        {/* Live price chip */}
        {latestQuote && (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-slate-300">{latestQuote.symbol}</span>
            <span className="font-mono font-semibold text-white">
              {Number(latestQuote.price).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
            <span
              className={
                parseFloat(latestQuote.change_pct) >= 0
                  ? "text-[#26a69a]"
                  : "text-[#ef5350]"
              }
            >
              {latestQuote.change_pct}%
            </span>
          </div>
        )}

        {/* WebSocket connection status */}
        <div className="flex items-center gap-1.5 text-xs">
          {isConnected ? (
            <>
              <Wifi size={13} className="text-[#26a69a]" />
              <span className="text-[#26a69a]">Live</span>
            </>
          ) : (
            <>
              <WifiOff size={13} className="text-slate-500" />
              <span className="text-slate-500">Offline</span>
            </>
          )}
        </div>
      </header>

      {/* ── Main body ────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* Left sidebar — Watchlist */}
        <aside className="hidden md:flex flex-col w-48 xl:w-56 border-r border-slate-700 shrink-0 overflow-hidden">
          <Watchlist />
        </aside>

        {/* Center — chart column */}
        <main className="flex flex-col flex-1 overflow-hidden min-w-0">

          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-slate-700 bg-[#1a1f2e] shrink-0">
            {/* Symbol search */}
            <form onSubmit={handleSymbolSearch} className="flex gap-1">
              <input
                value={symbolInput}
                onChange={(e) => setSymbolInput(e.target.value.toUpperCase())}
                maxLength={10}
                placeholder="Symbol…"
                className="w-24 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded bg-blue-600 px-2 py-1 text-xs font-medium hover:bg-blue-500 transition"
              >
                Go
              </button>
            </form>

            <div className="w-px h-4 bg-slate-700" />

            {/* Timeframe buttons */}
            <div className="flex gap-1">
              {INTERVALS.map((iv) => (
                <button
                  key={iv}
                  onClick={() => setTimeframe(iv)}
                  className={[
                    "rounded px-2 py-1 text-[10px] font-mono font-semibold uppercase transition",
                    timeframe === iv
                      ? "bg-blue-700 text-white"
                      : "bg-slate-800 text-slate-400 hover:text-slate-200",
                  ].join(" ")}
                >
                  {iv === "1D" ? "1D" : iv.replace("min", "m")}
                </button>
              ))}
            </div>

            <div className="w-px h-4 bg-slate-700" />

            {/* Indicator toggles */}
            <div className="flex gap-1">
              {INDICATOR_LABELS.map(({ key, label }) => {
                const active = enabledIndicators.has(key);
                return (
                  <button
                    key={key}
                    onClick={() => toggleIndicator(key)}
                    className={[
                      "rounded px-2 py-1 text-[10px] font-semibold transition",
                      active
                        ? "bg-slate-600 text-white"
                        : "bg-slate-900 text-slate-500 hover:text-slate-300",
                    ].join(" ")}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {isLoading && (
              <span className="text-[10px] text-slate-500 animate-pulse ml-auto">
                Loading…
              </span>
            )}
          </div>

          {/* Charts area */}
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* Main candlestick chart */}
            <div className="flex-1 min-h-0">
              <CandlestickChart
                ref={chartRef}
                bars={ohlcvData?.bars ?? []}
                liveQuote={latestQuote ?? undefined}
              />
              {mainChart && (
                <IndicatorOverlay
                  chart={mainChart}
                  sma={enabledIndicators.has("sma") ? indicatorData?.sma : undefined}
                  ema={enabledIndicators.has("ema") ? indicatorData?.ema : undefined}
                />
              )}
              {mainSeries && (
                <NewsMarkers
                  series={mainSeries}
                  articles={newsData?.articles ?? []}
                  onMarkerClick={(id) => setHighlightedArticle(id)}
                />
              )}
            </div>

            {/* RSI sub-chart */}
            {enabledIndicators.has("rsi") && mainChart && (
              <div className="h-28 xl:h-32 shrink-0 border-t border-slate-700">
                <RSIPanel
                  mainChart={mainChart}
                  rsi={indicatorData?.rsi ?? []}
                />
              </div>
            )}

            {/* MACD sub-chart */}
            {enabledIndicators.has("macd") && mainChart && (
              <div className="h-28 xl:h-32 shrink-0 border-t border-slate-700">
                <MACDPanel
                  mainChart={mainChart}
                  macd={indicatorData?.macd ?? []}
                />
              </div>
            )}

            {/* News panel — bottom strip */}
            <div className="h-44 xl:h-52 shrink-0 border-t border-slate-700">
              <NewsPanel highlightedId={highlightedArticleId} />
            </div>
          </div>
        </main>

        {/* Right sidebar — Insights + Alerts */}
        <aside className="hidden lg:flex flex-col w-52 xl:w-64 border-l border-slate-700 shrink-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto border-b border-slate-700">
            <InsightsPanel />
          </div>
          <div className="h-64 xl:h-72 shrink-0">
            <AlertsPanel />
          </div>
        </aside>
      </div>
    </div>
  );
}
