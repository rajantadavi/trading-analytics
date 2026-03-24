"use client";

import { Bell, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { useAlerts } from "@/hooks/useAlerts";
import { useChartStore } from "@/store/chartStore";
import type { AlertItem, AlertMetric, AlertOperator, CreateAlertPayload } from "@/types/auth";

export function AlertsPanel() {
  const { alerts, isLoading, remove } = useAlerts();
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">
          <Bell size={11} /> Alerts
        </span>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="rounded bg-blue-600 p-1 hover:bg-blue-500 transition"
          aria-label="Create alert"
        >
          <Plus size={11} />
        </button>
      </div>

      {showCreate && <CreateAlertForm onDone={() => setShowCreate(false)} />}

      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="text-xs text-slate-500 text-center py-4">Loading…</div>
        )}

        {!isLoading && alerts.length === 0 && (
          <div className="text-xs text-slate-500 text-center py-4 px-3">
            No alerts set. Click + to create one.
          </div>
        )}

        {alerts.map((alert) => (
          <AlertRow key={alert.id} alert={alert} onRemove={() => remove(alert.id)} />
        ))}
      </div>
    </div>
  );
}

function CreateAlertForm({ onDone }: { onDone: () => void }) {
  const activeSymbol = useChartStore((s) => s.activeSymbol);
  const { create, isCreating } = useAlerts();

  const [symbol, setSymbol] = useState(activeSymbol);
  const [metric, setMetric] = useState<AlertMetric>("price");
  const [operator, setOperator] = useState<AlertOperator>("gt");
  const [threshold, setThreshold] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: CreateAlertPayload = {
      symbol: symbol.toUpperCase(),
      metric,
      operator,
      threshold: parseFloat(threshold),
    };
    create(payload, { onSuccess: onDone });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-3 border-b border-slate-700 space-y-2 bg-slate-800/50"
    >
      <div className="flex gap-2">
        <input
          value={symbol}
          onChange={(e) => setSymbol(e.target.value.toUpperCase())}
          placeholder="Symbol"
          maxLength={10}
          className="w-20 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-white"
        />
        <select
          value={metric}
          onChange={(e) => setMetric(e.target.value as AlertMetric)}
          className="flex-1 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-white"
        >
          <option value="price">Price</option>
          <option value="rsi">RSI</option>
          <option value="macd_histogram">MACD Histogram</option>
        </select>
      </div>

      <div className="flex gap-2">
        <select
          value={operator}
          onChange={(e) => setOperator(e.target.value as AlertOperator)}
          className="w-20 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-white"
        >
          <option value="gt">Above &gt;</option>
          <option value="lt">Below &lt;</option>
        </select>
        <input
          type="number"
          step="any"
          required
          value={threshold}
          onChange={(e) => setThreshold(e.target.value)}
          placeholder="Threshold"
          className="flex-1 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-white"
        />
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={isCreating || !threshold}
          className="flex-1 rounded bg-blue-600 px-2 py-1 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 transition"
        >
          {isCreating ? "Saving…" : "Save alert"}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-400 hover:text-slate-200 transition"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function AlertRow({
  alert,
  onRemove,
}: {
  alert: AlertItem;
  onRemove: () => void;
}) {
  const isTriggered = !!alert.triggered_at;
  return (
    <div
      className={[
        "group flex items-start justify-between px-3 py-2 border-b border-slate-800",
        isTriggered ? "bg-amber-950/20" : "",
      ].join(" ")}
    >
      <div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-mono font-semibold text-slate-200">
            {alert.symbol}
          </span>
          {isTriggered && (
            <span className="rounded px-1 py-0.5 bg-amber-700 text-[10px] text-amber-100 font-semibold">
              Triggered
            </span>
          )}
        </div>
        <p className="text-[10px] text-slate-400 mt-0.5">
          {alert.metric} {alert.operator === "gt" ? ">" : "<"} {alert.threshold}
        </p>
      </div>
      <button
        onClick={onRemove}
        className="opacity-0 group-hover:opacity-100 transition text-slate-500 hover:text-red-400 mt-0.5"
        aria-label="Delete alert"
      >
        <Trash2 size={12} />
      </button>
    </div>
  );
}
