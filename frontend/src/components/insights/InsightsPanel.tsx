"use client";

import { useQuery } from "@tanstack/react-query";

import apiClient from "@/lib/api";
import { cn } from "@/lib/utils";
import { useChartStore } from "@/store/chartStore";
import type { InsightResponse, Insight, InsightSeverity } from "@/types/insights";

const SEVERITY_STYLES: Record<InsightSeverity, string> = {
  info: "bg-blue-900/40 border-blue-700 text-blue-300",
  warning: "bg-amber-900/40 border-amber-700 text-amber-300",
  highlight: "bg-purple-900/40 border-purple-700 text-purple-300",
};

const BADGE_STYLES: Record<InsightSeverity, string> = {
  info: "bg-blue-700 text-blue-100",
  warning: "bg-amber-600 text-amber-100",
  highlight: "bg-purple-700 text-purple-100",
};

export function InsightsPanel() {
  const activeSymbol = useChartStore((s) => s.activeSymbol);

  const { data, isLoading, error } = useQuery<InsightResponse>({
    queryKey: ["insights", activeSymbol],
    queryFn: async () => {
      const { data } = await apiClient.get<InsightResponse>(
        `/insights/${activeSymbol}`
      );
      return data;
    },
    staleTime: 60_000,
  });

  const insights = data?.insights ?? [];

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-slate-700">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          Observations
        </span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 p-2">
        {isLoading && (
          <div className="text-sm text-slate-500 text-center py-4">
            Analysing…
          </div>
        )}

        {error && (
          <div className="text-sm text-red-400 text-center py-4">
            Could not load observations
          </div>
        )}

        {!isLoading && insights.length === 0 && (
          <div className="text-sm text-slate-500 text-center py-4">
            No observations available
          </div>
        )}

        {insights.map((insight, i) => (
          <InsightCard key={i} insight={insight} />
        ))}

        {insights.length > 0 && (
          <p className="text-[10px] text-slate-600 text-center pt-2 pb-1">
            These are observations only — not financial advice.
          </p>
        )}
      </div>
    </div>
  );
}

function InsightCard({ insight }: { insight: Insight }) {
  return (
    <div
      className={cn(
        "rounded-lg border px-3 py-2 text-xs leading-relaxed",
        SEVERITY_STYLES[insight.severity]
      )}
    >
      <div className="flex items-center gap-2 mb-1">
        <span
          className={cn(
            "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
            BADGE_STYLES[insight.severity]
          )}
        >
          {insight.category}
        </span>
      </div>
      <p>{insight.observation}</p>
    </div>
  );
}
