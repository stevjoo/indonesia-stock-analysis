import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { ScreenerClient } from "@/components/ScreenerClient";
import { FILTER_COOKIE_NAME, parseFilterCookie } from "@/lib/filter-cookies";
import { getAllIdxStocks } from "@/lib/stock-service";

async function ScreenerDataLoader() {
  await connection();
  const [result, cookieStore] = await Promise.all([
    getAllIdxStocks(),
    cookies(),
  ]);

  const initialFilters = parseFilterCookie(
    cookieStore.get(FILTER_COOKIE_NAME)?.value
  );

  const sectors = Array.from(
    new Set(result.stocks.map((s) => s.sector).filter(Boolean))
  ).sort();
  const undervaluedQualityCount = result.stocks.filter(
    (s) => s.verdict === "UNDERVALUED" && s.fundamentalScore >= 60
  ).length;

  return (
    <ScreenerClient
      initialData={{
        totalCount: result.stocks.length,
        undervaluedQualityCount,
        sectors,
        sourceLabel: result.sourceLabel,
        updatedAt: result.updatedAt,
        stocks: result.stocks,
      }}
      initialFilters={initialFilters}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="animate-pulse space-y-4">
            <div className="h-36 rounded-2xl bg-slate-200" />
            <div className="h-24 rounded-2xl bg-slate-200" />
            <div className="h-96 rounded-2xl bg-slate-200" />
          </div>
        </div>
      }
    >
      <ScreenerDataLoader />
    </Suspense>
  );
}
