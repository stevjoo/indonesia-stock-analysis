import { fetchSectorsEnrichment } from "@/lib/providers/sectors";
import { fetchAllIdxStocksLive } from "@/lib/providers/tradingview";
import { fetchYahooStockBundle } from "@/lib/providers/yahoo";
import {
  calculateIntrinsicValuation,
  calculateScorecard,
  computeQuickValuation,
  computeValuationBands,
  DEFAULT_DCF_ASSUMPTIONS,
} from "@/lib/valuation";
import type { StockDetailData, StockScreenerRow } from "@/types/stock";

const MEMORY_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

let memoryMarketCache: {
  stocks: StockScreenerRow[];
  sourceLabel: string;
  updatedAt: string;
  fetchedAtMs: number;
} | null = null;

export interface MarketSnapshotResult {
  stocks: StockScreenerRow[];
  sourceLabel: string;
  updatedAt: string;
}

function toSafeSourceLabel(rawSource: "tradingview-live" | "snapshot-fallback"): string {
  return rawSource === "tradingview-live" ? "Live Market Feed" : "Snapshot Cache";
}

export async function getAllIdxStocks(options?: {
  forceRefresh?: boolean;
}): Promise<MarketSnapshotResult> {
  const now = Date.now();

  if (
    !options?.forceRefresh &&
    memoryMarketCache &&
    now - memoryMarketCache.fetchedAtMs < MEMORY_CACHE_TTL_MS
  ) {
    return {
      stocks: memoryMarketCache.stocks,
      sourceLabel: memoryMarketCache.sourceLabel,
      updatedAt: memoryMarketCache.updatedAt,
    };
  }

  const live = await fetchAllIdxStocksLive();
  const sorted = [...live.stocks].sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0));
  const sourceLabel = toSafeSourceLabel(live.source);

  memoryMarketCache = {
    stocks: sorted,
    sourceLabel,
    updatedAt: live.updatedAt,
    fetchedAtMs: now,
  };

  return {
    stocks: sorted,
    sourceLabel,
    updatedAt: live.updatedAt,
  };
}

export async function getStockDetail(rawTicker: string): Promise<StockDetailData | null> {
  const ticker = rawTicker.replace(/\.JK$/i, "").trim().toUpperCase();
  if (!ticker || !/^[A-Z0-9]{2,8}$/.test(ticker)) return null;

  const [market, yahoo, sectors] = await Promise.all([
    getAllIdxStocks(),
    fetchYahooStockBundle(ticker),
    fetchSectorsEnrichment(ticker),
  ]);

  const baseRow = market.stocks.find((s) => s.ticker === ticker) ?? null;

  if (!baseRow && !yahoo) {
    return null;
  }

  const price = yahoo?.price ?? baseRow?.price ?? 0;
  if (price <= 0) return null;

  // Keep upstream provider URLs/names hidden from client payload
  const dataSources: string[] = ["IDX Live Feed"];
  if (yahoo) dataSources.push("Historical Financials");
  if (sectors) dataSources.push("Enriched Profile");

  const mergedBase = {
    ticker,
    name: baseRow?.name ?? yahoo?.name ?? ticker,
    sector: baseRow?.sector ?? yahoo?.sector ?? "Other",
    industry: sectors?.subSector ?? baseRow?.industry ?? yahoo?.industry ?? "Other",
    price,
    changePct: yahoo?.changePct ?? baseRow?.changePct ?? null,
    volume: yahoo?.volume ?? baseRow?.volume ?? null,
    marketCap: yahoo?.marketCap ?? baseRow?.marketCap ?? null,
    per: yahoo?.per ?? baseRow?.per ?? null,
    pbv: yahoo?.pbv ?? baseRow?.pbv ?? null,
    ps: baseRow?.ps ?? null,
    evEbitda: baseRow?.evEbitda ?? null,
    roe: baseRow?.roe ?? yahoo?.roe ?? null,
    roa: baseRow?.roa ?? yahoo?.roa ?? null,
    roic: baseRow?.roic ?? null,
    der: baseRow?.der ?? yahoo?.der ?? null,
    currentRatio: baseRow?.currentRatio ?? yahoo?.currentRatio ?? null,
    dividendYield: baseRow?.dividendYield ?? yahoo?.dividendYield ?? null,
    dps: baseRow?.dps ?? yahoo?.dps ?? null,
    eps: yahoo?.eps ?? baseRow?.eps ?? null,
    bvps: yahoo?.bvps ?? baseRow?.bvps ?? null,
    revenue: baseRow?.revenue ?? yahoo?.revenue ?? null,
    netIncome: baseRow?.netIncome ?? yahoo?.netIncome ?? null,
    fcf: baseRow?.fcf ?? yahoo?.fcf ?? null,
    ebitda: baseRow?.ebitda ?? yahoo?.ebitda ?? null,
    totalDebt: baseRow?.totalDebt ?? null,
    totalEquity: baseRow?.totalEquity ?? null,
    grossMargin: baseRow?.grossMargin ?? yahoo?.grossMargin ?? null,
    operatingMargin: baseRow?.operatingMargin ?? yahoo?.operatingMargin ?? null,
    netMargin: baseRow?.netMargin ?? yahoo?.netMargin ?? null,
    revenueGrowthYoy: baseRow?.revenueGrowthYoy ?? yahoo?.revenueGrowthYoy ?? null,
    netIncomeGrowthYoy: baseRow?.netIncomeGrowthYoy ?? yahoo?.netIncomeGrowthYoy ?? null,
    epsGrowthYoy: baseRow?.epsGrowthYoy ?? null,
    high52w: yahoo?.high52w ?? baseRow?.high52w ?? null,
    low52w: yahoo?.low52w ?? baseRow?.low52w ?? null,
    updatedAt: new Date().toISOString(),
  };

  const annualFinancials = yahoo?.annualFinancials ?? [];
  const quarterlyFinancials = yahoo?.quarterlyFinancials ?? [];
  const priceHistory5Y = yahoo?.priceHistory5Y ?? [];
  const priceHistory1Y = yahoo?.priceHistory1Y ?? [];

  const bands = computeValuationBands(
    priceHistory5Y,
    annualFinancials,
    mergedBase.eps,
    mergedBase.bvps
  );

  const quickVal = computeQuickValuation(mergedBase);
  const fullStockInitial: StockScreenerRow = {
    ...mergedBase,
    ...quickVal,
    fundamentalScore: 50,
    fundamentalGrade: "C",
  };

  const intrinsic = calculateIntrinsicValuation(
    fullStockInitial,
    bands,
    DEFAULT_DCF_ASSUMPTIONS
  );

  const stockWithComposite: StockScreenerRow = {
    ...fullStockInitial,
    fairValue: intrinsic.compositeFairValue ?? quickVal.fairValue,
    marginOfSafety: intrinsic.marginOfSafetyPct ?? quickVal.marginOfSafety,
    verdict: intrinsic.verdict,
  };

  const scorecard = calculateScorecard(stockWithComposite, annualFinancials);
  stockWithComposite.fundamentalScore = scorecard.totalScore;
  stockWithComposite.fundamentalGrade = scorecard.grade;

  return {
    stock: stockWithComposite,
    profile: yahoo?.profile ?? {
      summary: null,
      website: null,
      employees: null,
      city: null,
      address: null,
    },
    annualFinancials,
    quarterlyFinancials,
    priceHistory5Y,
    priceHistory1Y,
    bands,
    scorecard,
    intrinsic,
    dataSources,
  };
}
