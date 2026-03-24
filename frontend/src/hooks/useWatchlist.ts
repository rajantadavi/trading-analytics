"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import apiClient from "@/lib/api";
import type { WatchlistItem } from "@/types/auth";

export function useWatchlist() {
  const qc = useQueryClient();

  const query = useQuery<WatchlistItem[]>({
    queryKey: ["watchlist"],
    queryFn: async () => {
      const { data } = await apiClient.get<WatchlistItem[]>("/watchlist");
      return data;
    },
    retry: 1,
  });

  const addMutation = useMutation({
    mutationFn: (symbol: string) =>
      apiClient.post<WatchlistItem>("/watchlist", { symbol }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["watchlist"] }),
  });

  const removeMutation = useMutation({
    mutationFn: (symbol: string) =>
      apiClient.delete(`/watchlist/${encodeURIComponent(symbol)}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["watchlist"] }),
  });

  return {
    items: query.data ?? [],
    isLoading: query.isLoading,
    add: addMutation.mutate,
    remove: removeMutation.mutate,
    isAdding: addMutation.isPending,
    isRemoving: removeMutation.isPending,
  };
}
