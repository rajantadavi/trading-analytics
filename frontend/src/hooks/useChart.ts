/**
 * useChart — orchestrates OHLCV + indicator queries for the active symbol.
 *
 * Both queries share the same stale time so refetches are coordinated.
 * The indicator query depends on the OHLCV query succeeding (it reuses
 * the same symbol/timeframe but is a separate backend endpoint).
 */

import { useQuery } from "@tanstack/react-query";

import apiClient from "@/lib/api";
import { useChartStore } from "@/store/chartStore";
import type { IndicatorResponse } from "@/types/indicators";
import type { OHLCVResponse } from "@/types/market";

const STALE_TIME = 60_000; // 1 minute — matches Redis cache TTL

export function useChart() {
  const { activeSymbol, timeframe, enabledIndicators } = useChartStore();

  const ohlcvQuery = useQuery<OHLCVResponse>({
    queryKey: ["ohlcv", activeSymbol, timeframe],
    queryFn: async () => {
      const { data } = await apiClient.get<OHLCVResponse>(
        `/market/${activeSymbol}/ohlcv`,
        { params: { interval: timeframe, outputsize: "compact" } }
      );
      return data;
    },
    staleTime: STALE_TIME,
    retry: 2,
  });

  // Request only the enabled indicator types to avoid unnecessary server computation
  const typesParam = Array.from(enabledIndicators).join(",");

  const indicatorQuery = useQuery<IndicatorResponse>({
    queryKey: ["indicators", activeSymbol, timeframe, typesParam],
    queryFn: async () => {
      const { data } = await apiClient.get<IndicatorResponse>(
        `/market/${activeSymbol}/indicators`,
        { params: { interval: timeframe, types: typesParam } }
      );
      return data;
    },
    staleTime: STALE_TIME,
    enabled: !!ohlcvQuery.data && enabledIndicators.size > 0,
    retry: 2,
  });

  return {
    ohlcvData: ohlcvQuery.data,
    indicatorData: indicatorQuery.data,
    isLoading: ohlcvQuery.isLoading,
    isIndicatorLoading: indicatorQuery.isLoading,
    error: ohlcvQuery.error ?? indicatorQuery.error,
  };
}
