"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  ExternalLink,
  GitCompare,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { StockCharts } from "@/components/StockCharts";
import { GradeBadge, VerdictBadge } from "@/components/VerdictBadge";
import {
  formatIDR,
  formatMultiple,
  formatNumberCompact,
  formatPct,
} from "@/lib/format";
import {
  calculateIntrinsicValuation,
  DEFAULT_DCF_ASSUMPTIONS,
} from "@/lib/valuation";
import {
  removeWatchlistItem,
  upsertWatchlistItem,
  useLocalWatchlist,
} from "@/lib/watchlist-client";
import type {
  DcfAssumptions,
  FinancialPeriod,
  StockDetailData,
} from "@/types/stock";

type StatementTab = "income" | "balance" | "cashflow";
type PeriodType = "annual" | "quarterly";

export function StockDetailClient({ data }: { data: StockDetailData }) {
  const { stock, profile, annualFinancials, quarterlyFinancials, bands, scorecard } =
    data;

  const [assumptions, setAssumptions] = useState<DcfAssumptions>(
    DEFAULT_DCF_ASSUMPTIONS
  );
  const [stmtTab, setStmtTab] = useState<StatementTab>("income");
  const [periodType, setPeriodType] = useState<PeriodType>("annual");

  const { items: watchlistItems } = useLocalWatchlist();
  const existingWatchlist = useMemo(
    () => watchlistItems.find((i) => i.ticker === stock.ticker) ?? null,
    [watchlistItems, stock.ticker]
  );
  const inWatchlist = Boolean(existingWatchlist);

  const [targetBuyDraft, setTargetBuyDraft] = useState<string | null>(null);
  const [thesisNoteDraft, setThesisNoteDraft] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const liveIntrinsic = useMemo(
    () => calculateIntrinsicValuation(stock, bands, assumptions),
    [stock, bands, assumptions]
  );

  const customMaxBuyPrice = useMemo(() => {
    if (!liveIntrinsic.compositeFairValue) return null;
    return liveIntrinsic.compositeFairValue * (1 - assumptions.targetMosPct / 100);
  }, [liveIntrinsic.compositeFairValue, assumptions.targetMosPct]);

  const targetBuyPrice =
    targetBuyDraft !== null
      ? targetBuyDraft
      : existingWatchlist?.targetBuyPrice !== null &&
          existingWatchlist?.targetBuyPrice !== undefined
        ? String(existingWatchlist.targetBuyPrice)
        : customMaxBuyPrice
          ? String(Math.round(customMaxBuyPrice))
          : "";

  const thesisNote =
    thesisNoteDraft !== null ? thesisNoteDraft : existingWatchlist?.thesisNote ?? "";

  function handleSaveWatchlist(e: React.FormEvent) {
    e.preventDefault();
    const num = targetBuyPrice.trim() ? Number(targetBuyPrice) : null;
    upsertWatchlistItem({
      ticker: stock.ticker,
      name: stock.name,
      targetBuyPrice: num !== null && Number.isFinite(num) ? num : null,
      thesisNote,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  }

  function handleRemoveWatchlist() {
    removeWatchlistItem(stock.ticker);
    setTargetBuyDraft(null);
    setThesisNoteDraft(null);
  }

  const periods: FinancialPeriod[] =
    periodType === "annual"
      ? [...annualFinancials].sort((a, b) => b.date.localeCompare(a.date))
      : [...quarterlyFinancials].sort((a, b) => b.date.localeCompare(a.date));

  const range52Pos = useMemo(() => {
    if (
      stock.low52w === null ||
      stock.high52w === null ||
      stock.high52w <= stock.low52w
    ) {
      return null;
    }
    return Math.max(
      0,
      Math.min(
        100,
        ((stock.price - stock.low52w) / (stock.high52w - stock.low52w)) * 100
      )
    );
  }, [stock.price, stock.low52w, stock.high52w]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to IDX Screener
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href={`/compare?tickers=${stock.ticker},BBCA,BBRI`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <GitCompare className="h-3.5 w-3.5" />
            Compare Peers
          </Link>
        </div>
      </div>

      {/* Header Overview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-sm font-bold text-white">
                IDX: {stock.ticker}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-medium text-slate-700">
                {stock.sector} • {stock.industry}
              </span>
              <VerdictBadge verdict={liveIntrinsic.verdict} />
            </div>

            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {stock.name}
            </h1>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <GradeBadge grade={scorecard.grade} score={scorecard.totalScore} />
              <span className="text-xs text-slate-500">
                Market Cap:{" "}
                <strong className="text-slate-800">
                  {formatIDR(stock.marketCap, true)}
                </strong>
              </span>
              {data.dataSources.length > 0 && (
                <span className="text-xs text-slate-400">
                  Sources: {data.dataSources.join(" + ")}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 lg:min-w-[270px] lg:items-end">
            <span className="text-xs font-medium text-slate-500">
              Latest Share Price
            </span>
            <div className="flex items-baseline gap-2.5">
              <span className="text-3xl font-bold text-slate-900 tabular-nums">
                {formatIDR(stock.price)}
              </span>
              {stock.changePct !== null && (
                <span
                  className={`text-sm font-bold tabular-nums ${
                    stock.changePct >= 0 ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {formatPct(stock.changePct, { signed: true })}
                </span>
              )}
            </div>

            {range52Pos !== null && (
              <div className="mt-1 w-full">
                <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                  <span>52W Low: {formatIDR(stock.low52w)}</span>
                  <span>52W High: {formatIDR(stock.high52w)}</span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${range52Pos}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Intrinsic Fair Value & Interactive Simulator */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">
                Intrinsic Fair Value & Margin of Safety Calculator
              </h2>
            </div>
            <VerdictBadge verdict={liveIntrinsic.verdict} />
          </div>

          <p className="text-sm text-slate-600">{liveIntrinsic.verdictDescription}</p>

          {/* Fair Value Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <span className="text-xs font-medium text-emerald-800">
                Composite Fair Value
              </span>
              <p className="mt-1 text-xl font-bold text-emerald-900 tabular-nums">
                {formatIDR(liveIntrinsic.compositeFairValue)}
              </p>
              <span className="text-[11px] text-emerald-700">
                Median of {liveIntrinsic.methodsUsed.length} models
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-xs font-medium text-slate-600">
                Margin of Safety (MoS)
              </span>
              <p
                className={`mt-1 text-xl font-bold tabular-nums ${
                  liveIntrinsic.marginOfSafetyPct !== null &&
                  liveIntrinsic.marginOfSafetyPct >= 15
                    ? "text-emerald-600"
                    : liveIntrinsic.marginOfSafetyPct !== null &&
                        liveIntrinsic.marginOfSafetyPct < 0
                      ? "text-rose-600"
                      : "text-amber-600"
                }`}
              >
                {formatPct(liveIntrinsic.marginOfSafetyPct, {
                  signed: true,
                  decimals: 1,
                })}
              </p>
              <span className="text-[11px] text-slate-500">
                Positive = discount to fair value
              </span>
            </div>

            <div className="col-span-2 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 sm:col-span-1">
              <span className="text-xs font-medium text-sky-800">
                Safe Buy Price (MoS {assumptions.targetMosPct}%)
              </span>
              <p className="mt-1 text-xl font-bold text-sky-900 tabular-nums">
                {formatIDR(customMaxBuyPrice)}
              </p>
              <span className="text-[11px] text-sky-700">
                {customMaxBuyPrice && stock.price <= customMaxBuyPrice
                  ? "Current price is in your buy zone"
                  : "Wait for price below this threshold"}
              </span>
            </div>
          </div>

          {/* Individual Valuation Models */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {[
              { label: "Graham Number", value: liveIntrinsic.grahamNumber },
              { label: "5Y Mean PER", value: liveIntrinsic.historicalPerFairValue },
              { label: "5Y Mean PBV", value: liveIntrinsic.historicalPbvFairValue },
              { label: "DCF Cash Flow", value: liveIntrinsic.dcfFairValue },
              { label: "DDM Dividend", value: liveIntrinsic.ddmFairValue },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5"
              >
                <span className="block text-[11px] text-slate-500">{m.label}</span>
                <span className="mt-0.5 block text-sm font-bold text-slate-900 tabular-nums">
                  {formatIDR(m.value)}
                </span>
              </div>
            ))}
          </div>

          {/* Interactive Sliders */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Calculator className="h-3.5 w-3.5 text-emerald-600" />
                Interactive DCF & Margin of Safety Assumptions
              </span>
              <button
                type="button"
                onClick={() => setAssumptions(DEFAULT_DCF_ASSUMPTIONS)}
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                Reset Defaults
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SliderControl
                label="5Y Annual Growth Assumption"
                value={assumptions.growthRatePct}
                min={0}
                max={25}
                step={0.5}
                suffix="%"
                onChange={(v) => setAssumptions((a) => ({ ...a, growthRatePct: v }))}
              />
              <SliderControl
                label="Discount Rate (WACC / Hurdle Rate)"
                value={assumptions.discountRatePct}
                min={8}
                max={18}
                step={0.5}
                suffix="%"
                onChange={(v) => setAssumptions((a) => ({ ...a, discountRatePct: v }))}
              />
              <SliderControl
                label="Terminal Growth Rate"
                value={assumptions.terminalGrowthPct}
                min={1}
                max={6}
                step={0.5}
                suffix="%"
                onChange={(v) => setAssumptions((a) => ({ ...a, terminalGrowthPct: v }))}
              />
              <SliderControl
                label="Target Margin of Safety (MoS)"
                value={assumptions.targetMosPct}
                min={10}
                max={50}
                step={5}
                suffix="%"
                onChange={(v) => setAssumptions((a) => ({ ...a, targetMosPct: v }))}
              />
            </div>
          </div>
        </div>

        {/* Watchlist & Target Buy Form */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4">
          <form onSubmit={handleSaveWatchlist} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Save to Watchlist
              </h2>
              {inWatchlist && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <BookmarkCheck className="h-3.5 w-3.5" /> Saved
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Set a maximum buy price so you stay disciplined and avoid chasing overvalued rallies.
            </p>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">
                Max Buy Price (IDR)
              </span>
              <input
                type="number"
                value={targetBuyPrice}
                onChange={(e) => setTargetBuyDraft(e.target.value)}
                placeholder="e.g. 5500"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">
                Investment Thesis Notes
              </span>
              <textarea
                rows={4}
                value={thesisNote}
                onChange={(e) => setThesisNoteDraft(e.target.value)}
                placeholder="Why are you tracking this stock? Key catalysts or risks?"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </label>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                <Bookmark className="h-4 w-4" />
                {inWatchlist ? "Update Target" : "Save to Watchlist"}
              </button>
              {inWatchlist && (
                <button
                  type="button"
                  onClick={handleRemoveWatchlist}
                  className="rounded-xl border border-rose-200 px-3 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  Remove
                </button>
              )}
            </div>

            {savedNotice && (
              <p className="text-xs font-medium text-emerald-700">
                Saved to your Watchlist! Check the Watchlist page to monitor all targets.
              </p>
            )}
          </form>

          <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600">
            <div className="font-semibold text-slate-800">Price Zones</div>
            <ul className="mt-1.5 space-y-1">
              <li>
                • Safe Buy (30% MoS):{" "}
                <strong>{formatIDR(liveIntrinsic.maxBuyPrice30)}</strong>
              </li>
              <li>
                • Fair Buy (20% MoS):{" "}
                <strong>{formatIDR(liveIntrinsic.maxBuyPrice20)}</strong>
              </li>
              <li>
                • Composite Fair Value:{" "}
                <strong>{formatIDR(liveIntrinsic.compositeFairValue)}</strong>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Interactive Price + Valuation Band + Financial Trend Charts */}
      <StockCharts
        priceHistory5Y={data.priceHistory5Y}
        priceHistory1Y={data.priceHistory1Y}
        bands={bands}
        annualFinancials={annualFinancials}
        fairValue={liveIntrinsic.compositeFairValue}
        safeBuyPrice={customMaxBuyPrice}
      />

      {/* 4-Pillar Fundamental Scorecard */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              4-Pillar Fundamental Scorecard
            </h2>
            <p className="text-xs text-slate-500">
              Strict zero-baseline scoring across profitability, balance-sheet health, growth, and valuation.
            </p>
          </div>
          <GradeBadge grade={scorecard.grade} score={scorecard.totalScore} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {scorecard.pillars.map((p) => {
            const pct = Math.round((p.score / p.maxScore) * 100);
            const barColor =
              pct >= 70
                ? "bg-emerald-600"
                : pct >= 50
                  ? "bg-amber-500"
                  : "bg-rose-500";
            return (
              <div
                key={p.key}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">{p.label}</span>
                  <span className="text-xs font-bold text-slate-900 tabular-nums">
                    {p.score}/{p.maxScore}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {p.highlights.length === 0 ? (
                    <span className="text-[11px] text-slate-400">Limited data</span>
                  ) : (
                    p.highlights.map((h) => (
                      <span
                        key={h}
                        className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200"
                      >
                        {h}
                      </span>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {(scorecard.strengths.length > 0 || scorecard.risks.length > 0) && (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" /> Fundamental Strengths
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                {scorecard.strengths.length === 0 ? (
                  <li>No standout fundamental strengths flagged.</li>
                ) : (
                  scorecard.strengths.map((s) => <li key={s}>• {s}</li>)
                )}
              </ul>
            </div>

            <div className="rounded-xl border border-rose-100 bg-rose-50/40 p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                <AlertTriangle className="h-4 w-4" /> Key Risks & Red Flags
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                {scorecard.risks.length === 0 ? (
                  <li>No major fundamental red flags detected.</li>
                ) : (
                  scorecard.risks.map((r) => <li key={r}>• {r}</li>)
                )}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* Complete Key Fundamental Ratios */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Key Fundamental & Valuation Ratios
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {[
            { label: "PER (TTM)", val: formatMultiple(stock.per) },
            { label: "PBV", val: formatMultiple(stock.pbv) },
            { label: "Price / Sales", val: formatMultiple(stock.ps) },
            { label: "EV / EBITDA", val: formatMultiple(stock.evEbitda) },
            { label: "EPS (TTM)", val: formatIDR(stock.eps) },
            { label: "BVPS", val: formatIDR(stock.bvps) },
            { label: "ROE", val: formatPct(stock.roe, { decimals: 2 }) },
            { label: "ROA", val: formatPct(stock.roa, { decimals: 2 }) },
            { label: "ROIC", val: formatPct(stock.roic, { decimals: 2 }) },
            { label: "Gross Margin", val: formatPct(stock.grossMargin, { decimals: 2 }) },
            { label: "Operating Margin", val: formatPct(stock.operatingMargin, { decimals: 2 }) },
            { label: "Net Margin", val: formatPct(stock.netMargin, { decimals: 2 }) },
            { label: "DER (Debt/Eq)", val: formatMultiple(stock.der) },
            { label: "Current Ratio", val: formatMultiple(stock.currentRatio) },
            { label: "Dividend Yield", val: formatPct(stock.dividendYield, { decimals: 2 }) },
            { label: "Dividend / Share", val: formatIDR(stock.dps) },
            { label: "Rev Growth YoY", val: formatPct(stock.revenueGrowthYoy, { signed: true }) },
            { label: "Net Income YoY", val: formatPct(stock.netIncomeGrowthYoy, { signed: true }) },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
            >
              <span className="block text-[11px] font-medium text-slate-500">
                {item.label}
              </span>
              <span className="mt-1 block text-sm font-bold text-slate-900 tabular-nums">
                {item.val}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Financial Statements Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Historical Financial Statements
            </h2>
            <p className="text-xs text-slate-500">
              Values in IDR (T = Trillion, B = Billion, M = Million).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPeriodType("annual")}
                className={`rounded-md px-3 py-1.5 ${
                  periodType === "annual"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                Annual
              </button>
              <button
                type="button"
                onClick={() => setPeriodType("quarterly")}
                className={`rounded-md px-3 py-1.5 ${
                  periodType === "quarterly"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                Quarterly
              </button>
            </div>

            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
              {[
                { key: "income", label: "Income Statement" },
                { key: "balance", label: "Balance Sheet" },
                { key: "cashflow", label: "Cash Flow" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setStmtTab(t.key as StatementTab)}
                  className={`rounded-md px-3 py-1.5 ${
                    stmtTab === t.key ? "bg-slate-900 text-white" : "text-slate-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {periods.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
            {periodType === "annual" ? "Annual" : "Quarterly"} financial statement data is unavailable for this ticker.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 text-left">Metric</th>
                  {periods.map((p) => (
                    <th key={p.period} className="px-3 py-2.5 text-right tabular-nums">
                      {p.period}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {getStatementRows(stmtTab).map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-800">
                      {row.label}
                    </td>
                    {periods.map((p) => {
                      const val = p[row.key];
                      return (
                        <td
                          key={`${row.key}-${p.period}`}
                          className="px-3 py-2.5 text-right text-slate-700 tabular-nums"
                        >
                          {row.isPerShare
                            ? formatIDR(val as number | null)
                            : formatNumberCompact(val as number | null)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Company Profile */}
      {(profile.summary || profile.website || profile.city) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Company Profile</h2>
            {profile.website && (
              <a
                href={profile.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                Official Website <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
          {profile.summary && (
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {profile.summary}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
            {profile.city && <span>City: {profile.city}</span>}
            {profile.employees && (
              <span>Employees: {profile.employees.toLocaleString("en-US")}</span>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function getStatementRows(tab: StatementTab): Array<{
  label: string;
  key: keyof FinancialPeriod;
  isPerShare?: boolean;
}> {
  if (tab === "income") {
    return [
      { label: "Total Revenue", key: "revenue" },
      { label: "Gross Profit", key: "grossProfit" },
      { label: "Operating Income", key: "operatingIncome" },
      { label: "EBITDA", key: "ebitda" },
      { label: "Net Income", key: "netIncome" },
      { label: "EPS (Earnings per Share)", key: "eps", isPerShare: true },
    ];
  }
  if (tab === "balance") {
    return [
      { label: "Cash & Equivalents", key: "cashAndEquivalents" },
      { label: "Total Assets", key: "totalAssets" },
      { label: "Total Debt", key: "totalDebt" },
      { label: "Total Liabilities", key: "totalLiabilities" },
      { label: "Total Equity", key: "totalEquity" },
      { label: "BVPS (Book Value / Share)", key: "bvps", isPerShare: true },
    ];
  }
  return [
    { label: "Operating Cash Flow (OCF)", key: "operatingCashFlow" },
    { label: "Capital Expenditure (CapEx)", key: "capex" },
    { label: "Free Cash Flow (FCF)", key: "freeCashFlow" },
    { label: "Dividends Paid", key: "dividendsPaid" },
  ];
}

function SliderControl({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block">
      <div className="flex justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-bold text-emerald-700 tabular-nums">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1.5 w-full accent-emerald-600"
      />
    </label>
  );
}
