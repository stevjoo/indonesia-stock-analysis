"use client";

import {
  BookmarkCheck,
  CheckCircle2,
  Download,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { GradeBadge, VerdictBadge } from "@/components/VerdictBadge";
import { formatIDR, formatPct } from "@/lib/format";
import {
  removeWatchlistItem,
  saveLocalWatchlist,
  upsertWatchlistItem,
  useLocalWatchlist,
} from "@/lib/watchlist-client";
import type { StockScreenerRow, WatchlistItem } from "@/types/stock";

export function WatchlistClient({ stocks }: { stocks: StockScreenerRow[] }) {
  const { items, ready: loaded } = useLocalWatchlist();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stockMap = useMemo(() => {
    const m = new Map<string, StockScreenerRow>();
    for (const s of stocks) m.set(s.ticker, s);
    return m;
  }, [stocks]);

  function handleUpdateTarget(
    item: WatchlistItem,
    nextTarget: string,
    nextNote: string
  ) {
    const num = nextTarget.trim() ? Number(nextTarget) : null;
    upsertWatchlistItem({
      ticker: item.ticker,
      name: item.name,
      targetBuyPrice: num !== null && Number.isFinite(num) ? num : null,
      thesisNote: nextNote,
    });
  }

  function handleDelete(ticker: string) {
    removeWatchlistItem(ticker);
  }

  function handleExport() {
    const blob = new Blob([JSON.stringify(items, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `idx-watchlist-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          const sanitized: WatchlistItem[] = [];
          for (const it of parsed.slice(0, 200)) {
            if (it && typeof it.ticker === "string") {
              const ticker = it.ticker.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 8);
              if (!ticker) continue;
              sanitized.push({
                ticker,
                name: String(it.name ?? ticker).slice(0, 120),
                targetBuyPrice:
                  typeof it.targetBuyPrice === "number" &&
                  Number.isFinite(it.targetBuyPrice)
                    ? it.targetBuyPrice
                    : null,
                thesisNote: String(it.thesisNote ?? "").slice(0, 1000),
                addedAt:
                  typeof it.addedAt === "string"
                    ? it.addedAt
                    : new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              });
            }
          }
          saveLocalWatchlist(sanitized);
        }
      } catch {
        // ignore invalid json
      }
    };
    reader.readAsText(file);
  }

  const readyToBuyCount = items.filter((it) => {
    const s = stockMap.get(it.ticker);
    return (
      s &&
      it.targetBuyPrice !== null &&
      s.price <= it.targetBuyPrice
    );
  }).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              <BookmarkCheck className="h-6 w-6 text-emerald-600" />
              Watchlist & Target Buy Prices
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Track your shortlisted stocks and see immediately when prices drop into your buy zone.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              No Database (Local Browser)
            </span>

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export JSON
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" /> Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="hidden"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
            <span className="text-xs text-slate-500">Tracked Stocks</span>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {items.length} stocks
            </p>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3.5">
            <span className="text-xs text-emerald-800">In Buy Zone</span>
            <p className="mt-1 text-xl font-bold text-emerald-800 tabular-nums">
              {readyToBuyCount} stocks
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-slate-100 bg-slate-50 p-3.5 sm:col-span-1">
            <span className="text-xs text-slate-500">Cross-Device Backup</span>
            <p className="mt-1 text-xs text-slate-600">
              Use <strong>Export / Import JSON</strong> above to move your watchlist between devices.
            </p>
          </div>
        </div>
      </section>

      {!loaded ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : items.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-800">
            Your watchlist is empty
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Open the IDX Screener or any stock detail page to save companies along with your max buy price.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Explore IDX Screener
          </Link>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => {
            const live = stockMap.get(item.ticker);
            const inBuyZone =
              live &&
              item.targetBuyPrice !== null &&
              live.price <= item.targetBuyPrice;
            const gapPct =
              live && item.targetBuyPrice && item.targetBuyPrice > 0
                ? ((live.price - item.targetBuyPrice) / item.targetBuyPrice) * 100
                : null;

            return (
              <WatchlistCard
                key={item.ticker}
                item={item}
                live={live}
                inBuyZone={Boolean(inBuyZone)}
                gapPct={gapPct}
                onSave={handleUpdateTarget}
                onDelete={handleDelete}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function WatchlistCard({
  item,
  live,
  inBuyZone,
  gapPct,
  onSave,
  onDelete,
}: {
  item: WatchlistItem;
  live?: StockScreenerRow;
  inBuyZone: boolean;
  gapPct: number | null;
  onSave: (item: WatchlistItem, target: string, note: string) => void;
  onDelete: (ticker: string) => void;
}) {
  const [target, setTarget] = useState(
    item.targetBuyPrice !== null ? String(item.targetBuyPrice) : ""
  );
  const [note, setNote] = useState(item.thesisNote);
  const [savedNotice, setSavedNotice] = useState(false);

  return (
    <div
      className={`rounded-2xl border bg-white p-5 shadow-sm ${
        inBuyZone ? "border-emerald-400 ring-1 ring-emerald-200" : "border-slate-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/stock/${item.ticker}`}
              className="font-mono text-lg font-bold text-slate-900 hover:text-emerald-700"
            >
              {item.ticker}
            </Link>
            {inBuyZone && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                <CheckCircle2 className="h-3 w-3" /> IN BUY ZONE
              </span>
            )}
            {live && <VerdictBadge verdict={live.verdict} compact />}
          </div>
          <p className="text-xs text-slate-500">{live?.name ?? item.name}</p>
        </div>

        <button
          type="button"
          onClick={() => onDelete(item.ticker)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          title="Remove"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {live && (
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
          <div>
            <span className="text-slate-500">Live Price</span>
            <p className="font-bold text-slate-900 tabular-nums">
              {formatIDR(live.price)}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Fair Value</span>
            <p className="font-bold text-slate-900 tabular-nums">
              {formatIDR(live.fairValue)}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Score</span>
            <div className="mt-0.5">
              <GradeBadge
                grade={live.fundamentalGrade}
                score={live.fundamentalScore}
              />
            </div>
          </div>
        </div>
      )}

      <div className="mt-3 space-y-2.5">
        <div className="flex items-end gap-2">
          <label className="flex-1">
            <span className="text-[11px] font-semibold text-slate-600">
              Max Buy Price (IDR)
            </span>
            <input
              type="number"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm tabular-nums"
            />
          </label>
          {gapPct !== null && (
            <span
              className={`pb-2 text-xs font-bold tabular-nums ${
                gapPct <= 0 ? "text-emerald-600" : "text-amber-600"
              }`}
            >
              {gapPct <= 0
                ? `${formatPct(Math.abs(gapPct), { decimals: 1 })} below target`
                : `${formatPct(gapPct, { decimals: 1 })} above target`}
            </span>
          )}
        </div>

        <label className="block">
          <span className="text-[11px] font-semibold text-slate-600">
            Thesis Notes
          </span>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Notes on thesis, target, or risks..."
            className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
          />
        </label>

        <div className="flex items-center justify-between pt-1">
          <Link
            href={`/stock/${item.ticker}`}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Open Full Analysis →
          </Link>
          <div className="flex items-center gap-2">
            {savedNotice && (
              <span className="text-[11px] font-semibold text-emerald-700">
                Saved!
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                onSave(item, target, note);
                setSavedNotice(true);
                setTimeout(() => setSavedNotice(false), 2000);
              }}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
