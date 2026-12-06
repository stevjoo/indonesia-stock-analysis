"use client";

import { GitCompare, Plus, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { GradeBadge, VerdictBadge } from "@/components/VerdictBadge";
import { formatIDR, formatMultiple, formatPct } from "@/lib/format";
import type { StockScreenerRow } from "@/types/stock";

const PRESET_GROUPS = [
  { label: "Big 4 Banks", tickers: ["BBCA", "BBRI", "BMRI", "BBNI"] },
  { label: "Telecom", tickers: ["TLKM", "ISAT", "EXCL"] },
  { label: "Consumer", tickers: ["ICBP", "INDF", "MYOR", "KLBF"] },
  { label: "Energy & Mining", tickers: ["ADRO", "PTBA", "ITMG", "ANTM"] },
];

export function CompareClient({ stocks }: { stocks: StockScreenerRow[] }) {
  const searchParams = useSearchParams();
  const initialTickers = useMemo(() => {
    const param = searchParams.get("tickers");
    if (param) {
      const parsed = param
        .split(",")
        .map((t) => t.trim().toUpperCase())
        .filter(Boolean)
        .slice(0, 4);
      if (parsed.length > 0) return parsed;
    }
    return ["BBCA", "BBRI", "BMRI", "BBNI"];
  }, [searchParams]);

  const [selectedTickers, setSelectedTickers] = useState<string[]>(initialTickers);
  const [tickerInput, setTickerInput] = useState("");

  const stockMap = useMemo(() => {
    const m = new Map<string, StockScreenerRow>();
    for (const s of stocks) m.set(s.ticker, s);
    return m;
  }, [stocks]);

  const selectedStocks = useMemo(
    () =>
      selectedTickers
        .map((t) => stockMap.get(t))
        .filter((s): s is StockScreenerRow => Boolean(s)),
    [selectedTickers, stockMap]
  );

  const suggestions = useMemo(() => {
    const q = tickerInput.trim().toLowerCase();
    if (!q) return [];
    return stocks
      .filter(
        (s) =>
          !selectedTickers.includes(s.ticker) &&
          (s.ticker.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [stocks, tickerInput, selectedTickers]);

  function addTicker(ticker: string) {
    const clean = ticker.trim().toUpperCase();
    if (!clean || selectedTickers.includes(clean) || selectedTickers.length >= 4) return;
    if (!stockMap.has(clean)) return;
    setSelectedTickers((prev) => [...prev, clean]);
    setTickerInput("");
  }

  function removeTicker(ticker: string) {
    setSelectedTickers((prev) => prev.filter((t) => t !== ticker));
  }

  const metricRows: Array<{
    label: string;
    bestMode?: "high" | "low";
    getNum?: (s: StockScreenerRow) => number | null;
    format: (s: StockScreenerRow) => string;
  }> = [
    { label: "Current Price", format: (s) => formatIDR(s.price) },
    {
      label: "Market Cap",
      bestMode: "high",
      getNum: (s) => s.marketCap,
      format: (s) => formatIDR(s.marketCap, true),
    },
    {
      label: "Estimated Fair Value",
      format: (s) => formatIDR(s.fairValue),
    },
    {
      label: "Margin of Safety",
      bestMode: "high",
      getNum: (s) => s.marginOfSafety,
      format: (s) => formatPct(s.marginOfSafety, { signed: true, decimals: 1 }),
    },
    {
      label: "PER (TTM)",
      bestMode: "low",
      getNum: (s) => (s.per !== null && s.per > 0 ? s.per : null),
      format: (s) => formatMultiple(s.per),
    },
    {
      label: "PBV",
      bestMode: "low",
      getNum: (s) => (s.pbv !== null && s.pbv > 0 ? s.pbv : null),
      format: (s) => formatMultiple(s.pbv),
    },
    {
      label: "ROE",
      bestMode: "high",
      getNum: (s) => s.roe,
      format: (s) => formatPct(s.roe, { decimals: 1 }),
    },
    {
      label: "ROA",
      bestMode: "high",
      getNum: (s) => s.roa,
      format: (s) => formatPct(s.roa, { decimals: 2 }),
    },
    {
      label: "Net Margin",
      bestMode: "high",
      getNum: (s) => s.netMargin,
      format: (s) => formatPct(s.netMargin, { decimals: 1 }),
    },
    {
      label: "DER (Debt/Equity)",
      bestMode: "low",
      getNum: (s) => s.der,
      format: (s) => formatMultiple(s.der),
    },
    {
      label: "Dividend Yield",
      bestMode: "high",
      getNum: (s) => s.dividendYield,
      format: (s) => formatPct(s.dividendYield, { decimals: 2 }),
    },
    {
      label: "Revenue Growth YoY",
      bestMode: "high",
      getNum: (s) => s.revenueGrowthYoy,
      format: (s) => formatPct(s.revenueGrowthYoy, { signed: true }),
    },
    {
      label: "Net Income Growth YoY",
      bestMode: "high",
      getNum: (s) => s.netIncomeGrowthYoy,
      format: (s) => formatPct(s.netIncomeGrowthYoy, { signed: true }),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              <GitCompare className="h-6 w-6 text-emerald-600" />
              Peer Comparison
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Compare up to 4 IDX stocks side by side to spot the highest quality and best valuation in a sector.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_GROUPS.map((g) => (
              <button
                key={g.label}
                type="button"
                onClick={() => setSelectedTickers(g.tickers)}
                className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {selectedStocks.map((s) => (
            <span
              key={s.ticker}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-900"
            >
              <span className="font-mono">{s.ticker}</span>
              <button
                type="button"
                onClick={() => removeTicker(s.ticker)}
                className="text-slate-400 hover:text-rose-600"
                aria-label={`Remove ${s.ticker}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}

          {selectedTickers.length < 4 && (
            <div className="relative w-64">
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={tickerInput}
                  onChange={(e) => setTickerInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (suggestions[0]) addTicker(suggestions[0].ticker);
                      else addTicker(tickerInput);
                    }
                  }}
                  placeholder="Add ticker (e.g. ASII)..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    addTicker(suggestions[0]?.ticker ?? tickerInput)
                  }
                  className="rounded-xl bg-slate-900 p-1.5 text-white hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {suggestions.length > 0 && (
                <div className="absolute right-0 left-0 z-20 mt-1 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                  {suggestions.map((item) => (
                    <button
                      key={item.ticker}
                      type="button"
                      onClick={() => addTicker(item.ticker)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-50"
                    >
                      <span className="font-mono font-bold">{item.ticker}</span>
                      <span className="truncate pl-2 text-slate-500">
                        {item.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="w-52 px-4 py-4 text-left text-xs font-semibold text-slate-600">
                  Comparison Metric
                </th>
                {selectedStocks.map((s) => (
                  <th key={s.ticker} className="px-4 py-4 text-left">
                    <Link
                      href={`/stock/${s.ticker}`}
                      className="group block space-y-1"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-bold text-slate-900 group-hover:text-emerald-700">
                          {s.ticker}
                        </span>
                        <VerdictBadge verdict={s.verdict} compact />
                      </div>
                      <div className="max-w-[180px] truncate text-xs font-normal text-slate-500">
                        {s.name}
                      </div>
                      <GradeBadge
                        grade={s.fundamentalGrade}
                        score={s.fundamentalScore}
                      />
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metricRows.map((row) => {
                let bestVal: number | null = null;
                if (row.bestMode && row.getNum) {
                  const vals = selectedStocks
                    .map(row.getNum)
                    .filter((v): v is number => v !== null);
                  if (vals.length > 0) {
                    bestVal =
                      row.bestMode === "high"
                        ? Math.max(...vals)
                        : Math.min(...vals);
                  }
                }

                return (
                  <tr key={row.label} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                      {row.label}
                    </td>
                    {selectedStocks.map((s) => {
                      const num = row.getNum ? row.getNum(s) : null;
                      const isBest =
                        bestVal !== null && num !== null && num === bestVal;
                      return (
                        <td
                          key={`${row.label}-${s.ticker}`}
                          className={`px-4 py-3 text-sm tabular-nums ${
                            isBest
                              ? "font-bold text-emerald-700 bg-emerald-50/40"
                              : "font-medium text-slate-800"
                          }`}
                        >
                          {row.format(s)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
