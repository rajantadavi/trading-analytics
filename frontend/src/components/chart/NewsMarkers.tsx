"use client";

/**
 * NewsMarkers
 *
 * Maps NewsArticle timestamps to TradingView SeriesMarkers on the
 * candlestick series, providing a visual overlay of news events on the chart.
 *
 * Clicking a marker fires `onMarkerClick(articleId)` so the parent can
 * highlight the corresponding article in the NewsPanel.
 */

import { ISeriesApi, SeriesMarker, UTCTimestamp } from "lightweight-charts";
import { useEffect } from "react";

import type { NewsArticle } from "@/types/news";

interface NewsMarkersProps {
  series: ISeriesApi<"Candlestick"> | null;
  articles: NewsArticle[];
  onMarkerClick?: (articleId: string) => void;
}

export function NewsMarkers({ series, articles, onMarkerClick: _onMarkerClick }: NewsMarkersProps) {
  useEffect(() => {
    if (!series || articles.length === 0) return;

    const markers: SeriesMarker<UTCTimestamp>[] = articles.map((article) => ({
      time: Math.floor(
        new Date(article.published_at).getTime() / 1000
      ) as UTCTimestamp,
      position: "aboveBar" as const,
      color: "#3b82f6",
      shape: "circle" as const,
      text: "N",
      id: article.id,
    }));

    // Sort markers by time — Lightweight Charts requires sorted markers
    markers.sort((a, b) => (a.time as number) - (b.time as number));
    series.setMarkers(markers);

    return () => {
      // Clear markers on cleanup (symbol change / unmount)
      try {
        series.setMarkers([]);
      } catch {
        // series may already be removed
      }
    };
  }, [series, articles]);

  // Marker click is handled at the chart level via subscribeClick in the parent
  // This component is purely a side-effect handler
  return null;
}
