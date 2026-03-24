"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { useWatchlist } from "@/hooks/useWatchlist";
import { useChartStore } from "@/store/chartStore";
import type { WatchlistItem } from "@/types/auth";

export function Watchlist() {
  const { items, isLoading, add, remove } = useWatchlist();
  const { activeSymbol, setActiveSymbol } = useChartStore();
  const [input, setInput] = useState("");

  const handleAdd = () => {
    const symbol = input.trim().toUpperCase();
    if (!symbol) return;
    add(symbol);
    setInput("");
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-slate-700">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          Watchlist
        </span>
      </div>

      {/* Add symbol input */}
      <div className="flex items-center gap-1 p-2 border-b border-slate-800">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          placeholder="Add symbol…"
          maxLength={10}
          className="flex-1 min-w-0 rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
        />
        <button
          onClick={handleAdd}
          disabled={!input.trim()}
          className="flex-shrink-0 rounded bg-blue-600 p-1.5 hover:bg-blue-500 disabled:opacity-40 transition"
          aria-label="Add to watchlist"
        >
          <Plus size={12} />
        </button>
      </div>

      {/* Items list */}
      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="text-xs text-slate-500 text-center py-4">Loading…</div>
        )}

        {!isLoading && items.length === 0 && (
          <div className="text-xs text-slate-500 text-center py-6 px-3">
            Add symbols above to start tracking them.
          </div>
        )}

        {items.map((item) => (
          <WatchlistRow
            key={item.id}
            item={item}
            isActive={item.symbol === activeSymbol}
            onSelect={() => setActiveSymbol(item.symbol)}
            onRemove={() => remove(item.symbol)}
          />
        ))}
      </div>
    </div>
  );
}

function WatchlistRow({
  item,
  isActive,
  onSelect,
  onRemove,
}: {
  item: WatchlistItem;
  isActive: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  return (
    <div
      className={[
        "group flex items-center justify-between px-3 py-2 cursor-pointer border-b border-slate-800 hover:bg-slate-800 transition-colors",
        isActive ? "bg-slate-800 border-l-2 border-l-blue-500" : "",
      ].join(" ")}
      onClick={onSelect}
    >
      <span
        className={[
          "text-sm font-mono font-semibold",
          isActive ? "text-blue-400" : "text-slate-200",
        ].join(" ")}
      >
        {item.symbol}
      </span>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="opacity-0 group-hover:opacity-100 transition text-slate-500 hover:text-red-400"
        aria-label={`Remove ${item.symbol}`}
      >
        <Trash2 size={12} />
      </button>
    </div>
  );
}
