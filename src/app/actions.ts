"use server";

import { headers } from "next/headers";
import { checkRateLimit, getClientIp, isSameOriginRequest } from "@/lib/security";
import { getAllIdxStocks } from "@/lib/stock-service";
import type { StockScreenerRow, ValuationVerdict } from "@/types/stock";

export interface QuickStockSuggestion {
  ticker: string;
  name: string;
  price: number;
  verdict: ValuationVerdict;
}

export interface ScreenerPayload {
  totalCount: number;
  undervaluedQualityCount: number;
  sectors: string[];
  sourceLabel: string;
  updatedAt: string;
  stocks: StockScreenerRow[];
}

async function assertActionSafe(bucketName: string, limitPerMin: number) {
  const hdrs = await headers();
  if (!isSameOriginRequest(hdrs)) {
    throw new Error("Forbidden.");
  }
  const ip = getClientIp(hdrs);
  const res = checkRateLimit(`action:${bucketName}:${ip}`, limitPerMin, 60_000);
  if (!res.allowed) {
    throw new Error("Rate limit exceeded. Please wait a moment before retrying.");
  }
}

export async function refreshScreenerAction(): Promise<ScreenerPayload> {
  await assertActionSafe("refresh", 10);
  const result = await getAllIdxStocks({ forceRefresh: true });
  const sectors = Array.from(
    new Set(result.stocks.map((s) => s.sector).filter(Boolean))
  ).sort();
  const undervaluedQualityCount = result.stocks.filter(
    (s) => s.verdict === "UNDERVALUED" && s.fundamentalScore >= 60
  ).length;

  return {
    totalCount: result.stocks.length,
    undervaluedQualityCount,
    sectors,
    sourceLabel: result.sourceLabel,
    updatedAt: result.updatedAt,
    stocks: result.stocks,
  };
}

export async function searchStocksAction(
  rawQuery: string
): Promise<QuickStockSuggestion[]> {
  await assertActionSafe("search", 60);
  const q = rawQuery.trim().slice(0, 40).toLowerCase();
  const result = await getAllIdxStocks();

  const matches = q
    ? result.stocks.filter(
        (s) =>
          s.ticker.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
      )
    : result.stocks;

  return matches.slice(0, 8).map((s) => ({
    ticker: s.ticker,
    name: s.name,
    price: s.price,
    verdict: s.verdict,
  }));
}
