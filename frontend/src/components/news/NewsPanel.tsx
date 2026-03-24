"use client";

import { useQuery } from "@tanstack/react-query";

import apiClient from "@/lib/api";
import { useChartStore } from "@/store/chartStore";
import type { NewsResponse, NewsArticle } from "@/types/news";

import { formatDistanceToNow } from "./formatDate";

interface NewsPanelProps {
  highlightedId?: string | null;
}

export function NewsPanel({ highlightedId }: NewsPanelProps) {
  const activeSymbol = useChartStore((s) => s.activeSymbol);

  const { data, isLoading } = useQuery<NewsResponse>({
    queryKey: ["news", activeSymbol],
    queryFn: async () => {
      const { data } = await apiClient.get<NewsResponse>(`/news/${activeSymbol}`);
      return data;
    },
    staleTime: 900_000, // 15 minutes
  });

  const articles = data?.articles ?? [];

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          News — {activeSymbol}
        </span>
        <span className="text-xs text-slate-500">{articles.length} articles</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="flex items-center justify-center h-20 text-slate-500 text-sm">
            Loading…
          </div>
        )}

        {!isLoading && articles.length === 0 && (
          <div className="flex items-center justify-center h-20 text-slate-500 text-sm">
            No articles found
          </div>
        )}

        {articles.map((article) => (
          <NewsItem
            key={article.id}
            article={article}
            highlighted={article.id === highlightedId}
          />
        ))}
      </div>
    </div>
  );
}

function NewsItem({
  article,
  highlighted,
}: {
  article: NewsArticle;
  highlighted: boolean;
}) {
  return (
    <a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      id={`news-${article.id}`}
      className={[
        "block px-3 py-2 border-b border-slate-800 hover:bg-slate-800 transition-colors",
        highlighted ? "ring-1 ring-inset ring-blue-500 bg-blue-950/30" : "",
      ].join(" ")}
    >
      <p className="text-xs font-medium text-slate-200 line-clamp-2 leading-relaxed">
        {article.title}
      </p>
      <div className="mt-1 flex items-center gap-2">
        <span className="text-[10px] text-slate-500">{article.source}</span>
        <span className="text-[10px] text-slate-600">·</span>
        <span className="text-[10px] text-slate-500">
          {formatDistanceToNow(article.published_at)}
        </span>
      </div>
    </a>
  );
}
