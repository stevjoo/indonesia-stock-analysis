import { connection } from "next/server";
import { Suspense } from "react";
import { WatchlistClient } from "@/components/WatchlistClient";
import { getAllIdxStocks } from "@/lib/stock-service";

async function WatchlistLoader() {
  await connection();
  const result = await getAllIdxStocks();
  return <WatchlistClient stocks={result.stocks} />;
}

export default function WatchlistPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      }
    >
      <WatchlistLoader />
    </Suspense>
  );
}
