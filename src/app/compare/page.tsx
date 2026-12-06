import { connection } from "next/server";
import { Suspense } from "react";
import { CompareClient } from "@/components/CompareClient";
import { getAllIdxStocks } from "@/lib/stock-service";

async function CompareLoader() {
  await connection();
  const result = await getAllIdxStocks();
  return <CompareClient stocks={result.stocks} />;
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      }
    >
      <CompareLoader />
    </Suspense>
  );
}
