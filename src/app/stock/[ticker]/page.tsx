import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { StockDetailClient } from "@/components/StockDetailClient";
import { getStockDetail } from "@/lib/stock-service";

async function StockDetailLoader({
  params,
}: {
  params: Promise<{ ticker: string }>;
}) {
  await connection();
  const { ticker } = await params;
  const detail = await getStockDetail(ticker);

  if (!detail) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">
            Stock {ticker.toUpperCase()} not found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Make sure you entered a valid IDX ticker symbol (for example: BBCA, BBRI, TLKM, ASII).
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Back to IDX Screener
          </Link>
        </div>
      </div>
    );
  }

  return <StockDetailClient data={detail} />;
}

export default function StockDetailPage({
  params,
}: {
  params: Promise<{ ticker: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="animate-pulse space-y-5">
            <div className="h-36 rounded-2xl bg-slate-200" />
            <div className="h-72 rounded-2xl bg-slate-200" />
            <div className="h-80 rounded-2xl bg-slate-200" />
          </div>
        </div>
      }
    >
      <StockDetailLoader params={params} />
    </Suspense>
  );
}
