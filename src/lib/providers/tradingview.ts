import fallbackData from "@/data/idx-fallback.json";
import { sanitizeNumber } from "@/lib/format";
import { calculateScorecard, computeQuickValuation } from "@/lib/valuation";
import type { StockScreenerRow } from "@/types/stock";

const TV_SCAN_COLUMNS = [
  "name",
  "description",
  "sector",
  "industry",
  "close",
  "change",
  "volume",
  "market_cap_basic",
  "price_earnings_ttm",
  "price_book_fq",
  "price_sales_current",
  "enterprise_value_ebitda_ttm",
  "return_on_equity",
  "return_on_assets",
  "return_on_invested_capital_fq",
  "debt_to_equity",
  "current_ratio",
  "dividends_yield_current",
  "dps_common_stock_prim_issue_fy",
  "earnings_per_share_basic_ttm",
  "book_value_per_share_fq",
  "total_revenue",
  "net_income",
  "free_cash_flow_ttm",
  "ebitda_ttm",
  "total_debt",
  "total_equity_fq",
  "gross_margin",
  "operating_margin",
  "net_margin",
  "total_revenue_yoy_growth_ttm",
  "net_income_yoy_growth_ttm",
  "earnings_per_share_diluted_yoy_growth_ttm",
  "price_52_week_high",
  "price_52_week_low",
] as const;

interface TvScanRow {
  s: string;
  d: unknown[];
}

interface TvScanResponse {
  totalCount?: number;
  data?: TvScanRow[];
}

function mapTvRow(row: TvScanRow, updatedAt: string): StockScreenerRow | null {
  const d = row.d;
  if (!Array.isArray(d) || d.length < 10) return null;

  const ticker = String(d[0] ?? "").trim().toUpperCase();
  const price = sanitizeNumber(d[4]);
  if (!ticker || price === null || price <= 0) return null;

  const base = {
    ticker,
    name: String(d[1] ?? ticker).trim(),
    sector: String(d[2] ?? "Other").trim() || "Other",
    industry: String(d[3] ?? "Other").trim() || "Other",
    price,
    changePct: sanitizeNumber(d[5]),
    volume: sanitizeNumber(d[6]),
    marketCap: sanitizeNumber(d[7]),
    per: sanitizeNumber(d[8]),
    pbv: sanitizeNumber(d[9]),
    ps: sanitizeNumber(d[10]),
    evEbitda: sanitizeNumber(d[11]),
    roe: sanitizeNumber(d[12]),
    roa: sanitizeNumber(d[13]),
    roic: sanitizeNumber(d[14]),
    der: sanitizeNumber(d[15]),
    currentRatio: sanitizeNumber(d[16]),
    dividendYield: sanitizeNumber(d[17]),
    dps: sanitizeNumber(d[18]),
    eps: sanitizeNumber(d[19]),
    bvps: sanitizeNumber(d[20]),
    revenue: sanitizeNumber(d[21]),
    netIncome: sanitizeNumber(d[22]),
    fcf: sanitizeNumber(d[23]),
    ebitda: sanitizeNumber(d[24]),
    totalDebt: sanitizeNumber(d[25]),
    totalEquity: sanitizeNumber(d[26]),
    grossMargin: sanitizeNumber(d[27]),
    operatingMargin: sanitizeNumber(d[28]),
    netMargin: sanitizeNumber(d[29]),
    revenueGrowthYoy: sanitizeNumber(d[30]),
    netIncomeGrowthYoy: sanitizeNumber(d[31]),
    epsGrowthYoy: sanitizeNumber(d[32]),
    high52w: sanitizeNumber(d[33]),
    low52w: sanitizeNumber(d[34]),
    updatedAt,
  };

  const quickVal = computeQuickValuation(base);
  const scorecard = calculateScorecard({
    ...base,
    marginOfSafety: quickVal.marginOfSafety,
  });

  return {
    ...base,
    ...quickVal,
    fundamentalScore: scorecard.totalScore,
    fundamentalGrade: scorecard.grade,
  };
}

export async function fetchAllIdxStocksLive(): Promise<{
  stocks: StockScreenerRow[];
  source: "tradingview-live" | "snapshot-fallback";
  updatedAt: string;
}> {
  const updatedAt = new Date().toISOString();

  try {
    const res = await fetch("https://scanner.tradingview.com/indonesia/scan", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0",
      },
      body: JSON.stringify({
        filter: [{ left: "exchange", operation: "equal", right: "IDX" }],
        options: { lang: "en" },
        columns: [...TV_SCAN_COLUMNS],
        sort: { sortBy: "market_cap_basic", sortOrder: "desc" },
        range: [0, 1500],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });

    if (res.ok) {
      const payload = (await res.json()) as TvScanResponse;
      if (Array.isArray(payload.data) && payload.data.length > 100) {
        const mapped = payload.data
          .map((row) => mapTvRow(row, updatedAt))
          .filter((item): item is StockScreenerRow => item !== null);
        if (mapped.length > 0) {
          return { stocks: mapped, source: "tradingview-live", updatedAt };
        }
      }
    }
  } catch (err) {
    console.warn("Live TradingView IDX scan failed, using fallback snapshot:", err);
  }

  const fallback = fallbackData as { fetchedAt?: string; data?: TvScanRow[] };
  const fallbackUpdatedAt = fallback.fetchedAt ?? updatedAt;
  const rows = Array.isArray(fallback.data)
    ? fallback.data
        .map((row) => mapTvRow(row, fallbackUpdatedAt))
        .filter((item): item is StockScreenerRow => item !== null)
    : [];

  return {
    stocks: rows,
    source: "snapshot-fallback",
    updatedAt: fallbackUpdatedAt,
  };
}
