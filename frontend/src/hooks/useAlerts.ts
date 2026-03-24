"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import apiClient from "@/lib/api";
import type { AlertItem, CreateAlertPayload } from "@/types/auth";

export function useAlerts() {
  const qc = useQueryClient();

  const query = useQuery<AlertItem[]>({
    queryKey: ["alerts"],
    queryFn: async () => {
      const { data } = await apiClient.get<AlertItem[]>("/alerts");
      return data;
    },
    retry: 1,
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateAlertPayload) =>
      apiClient.post<AlertItem>("/alerts", payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/alerts/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts"] }),
  });

  return {
    alerts: query.data ?? [],
    isLoading: query.isLoading,
    create: createMutation.mutate,
    remove: deleteMutation.mutate,
    isCreating: createMutation.isPending,
  };
}
