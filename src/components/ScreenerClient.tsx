"use client";

import {
  ArrowDownUp,
  Bookmark,
  BookmarkCheck,
  Cookie,
  Filter,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { refreshScreenerAction, type ScreenerPayload } from "@/app/actions";
import { GradeBadge, VerdictBadge } from "@/components/VerdictBadge";
import {
  clearFilterCookieClient,
  DEFAULT_FILTER_STATE,
  writeFilterCookieClient,
  type PresetKey,
  type ScreenerFilterState,
  type SortField,
} from "@/lib/filter-cookies";
import { formatIDR, formatMultiple, formatPct } from "@/lib/format";
import {
  removeWatchlistItem,
  upsertWatchlistItem,
  useLocalWatchlist,
} from "@/lib/watchlist-client";
import type { StockScreenerRow, ValuationVerdict } from "@/types/stock";

const PAGE_SIZE = 50;

export function ScreenerClient({
  initialData,
  initialFilters,
}: {
  initialData: ScreenerPayload;
  initialFilters: ScreenerFilterState;
}) {
  const [data, setData] = useState<ScreenerPayload>(initialData);
  const [refreshing, setRefreshing] = useState(false);

  const [filters, setFilters] = useState<ScreenerFilterState>(initialFilters);
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      initialFilters.maxPer ||
        initialFilters.maxPbv ||
        initialFilters.minRoe ||
        initialFilters.minScore
    )
  );

  const [page, setPage] = useState(1);
  const { items: watchlistItems } = useLocalWatchlist();
  const watchlistTickers = useMemo(
    () => new Set(watchlistItems.map((i) => i.ticker)),
    [watchlistItems]
  );

  function updateFilters(updater: (prev: ScreenerFilterState) => ScreenerFilterState) {
    setFilters((prev) => {
      const next = updater(prev);
      writeFilterCookieClient(next);
      return next;
    });
    setPage(1);
  }

  function handleResetFilters() {
    setFilters(DEFAULT_FILTER_STATE);
    clearFilterCookieClient();
    setShowAdvanced(false);
    setPage(1);
  }

  async function handleRefreshLive() {
    setRefreshing(true);
    try {
      const next = await refreshScreenerAction();
      setData(next);
    } catch {
      // ignore transient rate limit errors in UI
    } finally {
      setRefreshing(false);
    }
  }

  function toggleWatchlist(stock: StockScreenerRow) {
    if (watchlistTickers.has(stock.ticker)) {
      removeWatchlistItem(stock.ticker);
    } else {
      const defaultBuy =
        stock.fairValue !== null ? Math.round(stock.fairValue * 0.8) : null;
      upsertWatchlistItem({
        ticker: stock.ticker,
        name: stock.name,
        targetBuyPrice: defaultBuy,
        thesisNote: "",
      });
    }
  }

  function applyPreset(key: PresetKey) {
    updateFilters((prev) => {
      if (key === "all") {
        return {
          ...prev,
          preset: "all",
          verdictFilter: "ALL",
          maxPer: "",
          maxPbv: "",
          minRoe: "",
          minScore: "",
          sortBy: "marketCap",
          sortDir: "desc",
        };
      }
      if (key === "quality-value") {
        return {
          ...prev,
          preset: "quality-value",
          verdictFilter: "UNDERVALUED",
          maxPer: "18",
          maxPbv: "",
          minRoe: "12",
          minScore: "60",
          sortBy: "marginOfSafety",
          sortDir: "desc",
        };
      }
      if (key === "dividend") {
        return {
          ...prev,
          preset: "dividend",
          verdictFilter: "ALL",
          maxPer: "20",
          maxPbv: "",
          minRoe: "8",
          minScore: "50",
          sortBy: "dividendYield",
          sortDir: "desc",
        };
      }
      if (key === "bluechip") {
        return {
          ...prev,
          preset: "bluechip",
          verdictFilter: "ALL",
          maxPer: "22",
          maxPbv: "",
          minRoe: "12",
          minScore: "60",
          sortBy: "marketCap",
          sortDir: "desc",
        };
      }
      return {
        ...prev,
        preset: "deep-value",
        verdictFilter: "UNDERVALUED",
        maxPer: "12",
        maxPbv: "1",
        minRoe: "",
        minScore: "45",
        sortBy: "pbv",
        sortDir: "asc",
      };
    });
  }

  function toggleSort(field: SortField) {
    updateFilters((prev) => {
      if (prev.sortBy === field) {
        return { ...prev, sortDir: prev.sortDir === "desc" ? "asc" : "desc" };
      }
      return {
        ...prev,
        sortBy: field,
        sortDir: field === "per" || field === "pbv" ? "asc" : "desc",
      };
    });
  }

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const maxPerNum = filters.maxPer !== "" ? Number(filters.maxPer) : null;
    const maxPbvNum = filters.maxPbv !== "" ? Number(filters.maxPbv) : null;
    const minRoeNum = filters.minRoe !== "" ? Number(filters.minRoe) : null;
    const minScoreNum = filters.minScore !== "" ? Number(filters.minScore) : null;

    const list = data.stocks.filter((s) => {
      if (q && !s.ticker.toLowerCase().includes(q) && !s.name.toLowerCase().includes(q)) {
        return false;
      }
      if (filters.sector !== "ALL" && s.sector !== filters.sector) return false;
      if (filters.verdictFilter !== "ALL" && s.verdict !== filters.verdictFilter) {
        return false;
      }

      if (
        filters.preset === "dividend" &&
        (s.dividendYield === null || s.dividendYield < 4.5)
      ) {
        return false;
      }
      if (
        filters.preset === "bluechip" &&
        (s.marketCap === null || s.marketCap < 10e12)
      ) {
        return false;
      }
      if (filters.preset === "deep-value" && (s.eps === null || s.eps <= 0)) {
        return false;
      }

      if (maxPerNum !== null && Number.isFinite(maxPerNum)) {
        if (s.per === null || s.per <= 0 || s.per > maxPerNum) return false;
      }
      if (maxPbvNum !== null && Number.isFinite(maxPbvNum)) {
        if (s.pbv === null || s.pbv <= 0 || s.pbv > maxPbvNum) return false;
      }
      if (minRoeNum !== null && Number.isFinite(minRoeNum)) {
        if (s.roe === null || s.roe < minRoeNum) return false;
      }
      if (minScoreNum !== null && Number.isFinite(minScoreNum)) {
        if (s.fundamentalScore < minScoreNum) return false;
      }

      return true;
    });

    list.sort((a, b) => {
      const av = a[filters.sortBy];
      const bv = b[filters.sortBy];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return filters.sortDir === "desc" ? bv - av : av - bv;
    });

    return list;
  }, [data.stocks, filters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const formattedTime = useMemo(() => {
    try {
      return new Date(data.updatedAt).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return data.updatedAt;
    }
  }, [data.updatedAt]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Hero / Market Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <Sparkles className="h-3.5 w-3.5" />
              Full Indonesia Stock Exchange (IDX / BEI) Screener
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Find Quality Indonesian Stocks Without Overpaying
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Automated fundamental scoring across{" "}
              <strong className="text-slate-900">{data.totalCount} IDX-listed equities</strong>{" "}
              with intrinsic fair value estimates and Margin of Safety.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <div className="flex items-center gap-1.5 font-medium text-slate-800">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                {data.sourceLabel}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Updated: {formattedTime}
              </div>
            </div>

            <button
              type="button"
              onClick={handleRefreshLive}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Refreshing..." : "Refresh Live"}
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <span className="text-xs font-medium text-slate-500">Total IDX Stocks</span>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {data.totalCount}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5">
            <span className="text-xs font-medium text-emerald-700">
              Quality & Undervalued
            </span>
            <p className="mt-1 text-xl font-bold text-emerald-800 tabular-nums">
              {data.undervaluedQualityCount} stocks
            </p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <span className="text-xs font-medium text-slate-500">Matching Filters</span>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {filtered.length} stocks
            </p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <span className="text-xs font-medium text-slate-500">Your Watchlist</span>
            <Link
              href="/watchlist"
              className="mt-1 flex items-center gap-1.5 text-xl font-bold text-emerald-700 hover:underline tabular-nums"
            >
              {watchlistTickers.size} stocks
              <TrendingUp className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Preset Strategies & Cookie-Persisted Filters */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "all", label: "All IDX Stocks" },
              { key: "quality-value", label: "Quality & Cheap (MoS ≥ 15%)" },
              { key: "bluechip", label: "Healthy Blue Chips" },
              { key: "dividend", label: "High Dividend (≥ 4.5%)" },
              { key: "deep-value", label: "Deep Value (PBV < 1x)" },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => applyPreset(item.key as PresetKey)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  filters.preset === item.key
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              <Cookie className="h-3 w-3 text-amber-600" />
              Filters saved in Cookie
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) =>
                updateFilters((p) => ({ ...p, search: e.target.value }))
              }
              placeholder="Filter by ticker or company name..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={filters.sector}
              onChange={(e) =>
                updateFilters((p) => ({ ...p, sector: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Sectors ({data.sectors.length})</option>
              {data.sectors.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={filters.verdictFilter}
              onChange={(e) =>
                updateFilters((p) => ({
                  ...p,
                  verdictFilter: e.target.value as ValuationVerdict | "ALL",
                }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Valuation Statuses</option>
              <option value="UNDERVALUED">Undervalued (Buy Zone)</option>
              <option value="FAIR">Fair Value</option>
              <option value="OVERVALUED">Overvalued</option>
              <option value="SPECULATIVE">Speculative / Loss</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Filter className="h-4 w-4" />
              Ratio Filters
            </button>
          </div>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Max PER (x)</span>
              <input
                type="number"
                value={filters.maxPer}
                onChange={(e) =>
                  updateFilters((p) => ({ ...p, maxPer: e.target.value }))
                }
                placeholder="e.g. 15"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Max PBV (x)</span>
              <input
                type="number"
                step="0.1"
                value={filters.maxPbv}
                onChange={(e) =>
                  updateFilters((p) => ({ ...p, maxPbv: e.target.value }))
                }
                placeholder="e.g. 1.5"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Min ROE (%)</span>
              <input
                type="number"
                value={filters.minRoe}
                onChange={(e) =>
                  updateFilters((p) => ({ ...p, minRoe: e.target.value }))
                }
                placeholder="e.g. 12"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Min Score (0-100)</span>
              <input
                type="number"
                value={filters.minScore}
                onChange={(e) =>
                  updateFilters((p) => ({ ...p, minScore: e.target.value }))
                }
                placeholder="e.g. 60"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
            </label>
          </div>
        )}
      </section>

      {/* Screener Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Stock</th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("price")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Price <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("marketCap")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Mkt Cap <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("per")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    PER <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("pbv")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    PBV <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("roe")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    ROE <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("dividendYield")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Div Yield <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">Fair Value</th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("marginOfSafety")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    MoS <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort("fundamentalScore")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Score <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-center">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-12 text-center text-sm text-slate-500">
                    No stocks match the selected filters. Try relaxing your criteria.
                  </td>
                </tr>
              ) : (
                pageRows.map((s) => {
                  const saved = watchlistTickers.has(s.ticker);
                  const mosPositive = s.marginOfSafety !== null && s.marginOfSafety > 0;
                  return (
                    <tr
                      key={s.ticker}
                      className="transition hover:bg-emerald-50/30"
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={`/stock/${s.ticker}`}
                          className="group block max-w-[230px]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                              {s.ticker}
                            </span>
                            <span className="truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              {s.sector}
                            </span>
                          </div>
                          <p className="truncate text-xs text-slate-500">
                            {s.name}
                          </p>
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <div className="font-semibold text-slate-900">
                          {formatIDR(s.price)}
                        </div>
                        {s.changePct !== null && (
                          <div
                            className={`text-[11px] font-medium ${
                              s.changePct >= 0 ? "text-emerald-600" : "text-rose-600"
                            }`}
                          >
                            {formatPct(s.changePct, { signed: true })}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-medium text-slate-700 tabular-nums">
                        {formatIDR(s.marketCap, true)}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-medium text-slate-800 tabular-nums">
                        {formatMultiple(s.per)}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-medium text-slate-800 tabular-nums">
                        {formatMultiple(s.pbv)}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-medium text-slate-800 tabular-nums">
                        {formatPct(s.roe, { decimals: 1 })}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-medium text-slate-800 tabular-nums">
                        {formatPct(s.dividendYield, { decimals: 2 })}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-semibold text-slate-900 tabular-nums">
                        {s.fairValue ? formatIDR(s.fairValue) : "—"}
                      </td>
                      <td
                        className={`px-3 py-3 text-right text-xs font-bold tabular-nums ${
                          s.marginOfSafety === null
                            ? "text-slate-400"
                            : mosPositive
                              ? "text-emerald-600"
                              : "text-rose-600"
                        }`}
                      >
                        {formatPct(s.marginOfSafety, { signed: true, decimals: 1 })}
                      </td>
                      <td className="px-3 py-3">
                        <GradeBadge grade={s.fundamentalGrade} score={s.fundamentalScore} />
                      </td>
                      <td className="px-3 py-3">
                        <VerdictBadge verdict={s.verdict} compact />
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleWatchlist(s)}
                          title={saved ? "Remove from Watchlist" : "Save to Watchlist"}
                          className={`rounded-lg p-1.5 transition ${
                            saved
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          }`}
                        >
                          {saved ? (
                            <BookmarkCheck className="h-4 w-4" />
                          ) : (
                            <Bookmark className="h-4 w-4" />
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <span>
            Showing{" "}
            <strong>
              {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)}
            </strong>{" "}
            of <strong>{filtered.length}</strong> stocks
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="px-2 font-medium tabular-nums">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
