/**
 * useWebSocket — React hook that manages a WebSocketClient lifecycle.
 *
 * Opens a connection when the component mounts (and the user is authenticated),
 * closes it on unmount, and reopens it when the symbol changes.
 *
 * The live quote received from the server can be used to update the chart's
 * last candle via the returned `latestQuote` state.
 */

"use client";

import { useEffect, useRef, useState } from "react";

import { WebSocketClient } from "@/lib/websocket";
import { useAuthStore } from "@/store/authStore";

export interface LiveQuote {
  symbol: string;
  price: number;
  change: number;
  change_pct: string;
  time: number;
}

export function useWebSocket(symbol: string) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [latestQuote, setLatestQuote] = useState<LiveQuote | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const clientRef = useRef<WebSocketClient | null>(null);

  useEffect(() => {
    if (!accessToken || !symbol) return;

    // Clean up any previous connection for a different symbol
    clientRef.current?.close();

    const client = new WebSocketClient(
      symbol,
      () => useAuthStore.getState().accessToken,
      (data) => setLatestQuote(data as LiveQuote),
      setIsConnected
    );

    client.connect();
    clientRef.current = client;

    return () => {
      client.close();
      clientRef.current = null;
    };
  }, [symbol, accessToken]);

  return { latestQuote, isConnected };
}
