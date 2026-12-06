"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatIDR, formatMultiple, formatNumberCompact } from "@/lib/format";
import type {
  FinancialPeriod,
  PricePoint,
  ValuationBandStats,
} from "@/types/stock";

type ChartTab = "price-5y" | "price-1y" | "per-band" | "pbv-band" | "financials";

export function StockCharts({
  priceHistory5Y,
  priceHistory1Y,
  bands,
  annualFinancials,
  fairValue,
  safeBuyPrice,
}: {
  priceHistory5Y: PricePoint[];
  priceHistory1Y: PricePoint[];
  bands: ValuationBandStats;
  annualFinancials: FinancialPeriod[];
  fairValue: number | null;
  safeBuyPrice: number | null;
}) {
  const [tab, setTab] = useState<ChartTab>("price-1y");

  const financialChartData = useMemo(
    () =>
      [...annualFinancials]
        .sort((a, b) => a.period.localeCompare(b.period))
        .map((f) => ({
          period: f.period,
          Revenue: f.revenue ? Number((f.revenue / 1e12).toFixed(2)) : null,
          NetIncome: f.netIncome ? Number((f.netIncome / 1e12).toFixed(2)) : null,
          FCF: f.freeCashFlow ? Number((f.freeCashFlow / 1e12).toFixed(2)) : null,
        })),
    [annualFinancials]
  );

  const tabs: { key: ChartTab; label: string }[] = [
    { key: "price-1y", label: "1Y Price" },
    { key: "price-5y", label: "5Y Price" },
    { key: "per-band", label: "PER Band (5Y)" },
    { key: "pbv-band", label: "PBV Band (5Y)" },
    { key: "financials", label: "Revenue & Profit" },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Price Action, Valuation Bands & Financial Trends
          </h2>
          <p className="text-xs text-slate-500">
            Compare current price and multiples against their 5-year historical averages.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === t.key
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-80 w-full">
        {(tab === "price-1y" || tab === "price-5y") && (
          <PriceHistoryChart
            points={tab === "price-1y" ? priceHistory1Y : priceHistory5Y}
            fairValue={fairValue}
            safeBuyPrice={safeBuyPrice}
          />
        )}

        {tab === "per-band" && (
          <BandChart
            points={bands.points.filter((p) => p.per !== null)}
            dataKey="per"
            label="PER (x)"
            mean={bands.meanPer}
            minus1Sd={bands.perMinus1Sd}
            plus1Sd={bands.perPlus1Sd}
          />
        )}

        {tab === "pbv-band" && (
          <BandChart
            points={bands.points.filter((p) => p.pbv !== null)}
            dataKey="pbv"
            label="PBV (x)"
            mean={bands.meanPbv}
            minus1Sd={bands.pbvMinus1Sd}
            plus1Sd={bands.pbvPlus1Sd}
          />
        )}

        {tab === "financials" && (
          <>
            {financialChartData.length === 0 ? (
              <EmptyChart message="Annual historical financial statements are not available for this stock." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={financialChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `${v}T`}
                  />
                  <Tooltip
                    formatter={(val) =>
                      typeof val === "number" ? `Rp ${val} T` : "—"
                    }
                  />
                  <Legend />
                  <Bar
                    dataKey="Revenue"
                    name="Revenue (IDR T)"
                    fill="#0f172a"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="NetIncome"
                    name="Net Income (IDR T)"
                    fill="#059669"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="FCF"
                    name="Free Cash Flow (IDR T)"
                    fill="#0284c7"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function PriceHistoryChart({
  points,
  fairValue,
  safeBuyPrice,
}: {
  points: PricePoint[];
  fairValue: number | null;
  safeBuyPrice: number | null;
}) {
  if (points.length === 0) {
    return <EmptyChart message="Historical price data is unavailable." />;
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={points}>
        <defs>
          <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={30} />
        <YAxis
          domain={["auto", "auto"]}
          tick={{ fontSize: 11 }}
          tickFormatter={(v) => formatNumberCompact(v)}
          width={68}
        />
        <Tooltip
          formatter={(val) => (typeof val === "number" ? formatIDR(val) : "—")}
          labelFormatter={(label) => `Date: ${label}`}
        />
        <Area
          type="monotone"
          dataKey="close"
          name="Closing Price"
          stroke="#059669"
          strokeWidth={2}
          fill="url(#priceFill)"
        />
        {fairValue !== null && (
          <ReferenceLine
            y={fairValue}
            stroke="#0284c7"
            strokeDasharray="4 4"
            label={{
              value: `Fair ${formatIDR(fairValue)}`,
              position: "insideTopRight",
              fill: "#0284c7",
              fontSize: 11,
            }}
          />
        )}
        {safeBuyPrice !== null && (
          <ReferenceLine
            y={safeBuyPrice}
            stroke="#16a34a"
            strokeDasharray="4 4"
            label={{
              value: `Safe Buy ${formatIDR(safeBuyPrice)}`,
              position: "insideBottomRight",
              fill: "#16a34a",
              fontSize: 11,
            }}
          />
        )}
      </AreaChart>
    </ResponsiveContainer>
  );
}

function BandChart({
  points,
  dataKey,
  label,
  mean,
  minus1Sd,
  plus1Sd,
}: {
  points: Array<{ date: string; per: number | null; pbv: number | null }>;
  dataKey: "per" | "pbv";
  label: string;
  mean: number | null;
  minus1Sd: number | null;
  plus1Sd: number | null;
}) {
  if (points.length === 0) {
    return (
      <EmptyChart
        message={`Insufficient historical ${label} data (negative earnings/equity or limited filing history).`}
      />
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={points}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={30} />
        <YAxis
          domain={["auto", "auto"]}
          tick={{ fontSize: 11 }}
          tickFormatter={(v) => `${Number(v).toFixed(1)}x`}
          width={56}
        />
        <Tooltip
          formatter={(val) =>
            typeof val === "number" ? formatMultiple(val) : "—"
          }
          labelFormatter={(l) => `Date: ${l}`}
        />
        <Line
          type="monotone"
          dataKey={dataKey}
          name={label}
          stroke="#0f172a"
          strokeWidth={2}
          dot={false}
        />
        {mean !== null && (
          <ReferenceLine
            y={mean}
            stroke="#0284c7"
            strokeDasharray="4 4"
            label={{
              value: `Mean ${mean.toFixed(1)}x`,
              position: "insideTopRight",
              fill: "#0284c7",
              fontSize: 11,
            }}
          />
        )}
        {minus1Sd !== null && (
          <ReferenceLine
            y={minus1Sd}
            stroke="#059669"
            strokeDasharray="4 4"
            label={{
              value: `-1 SD Cheap (${minus1Sd.toFixed(1)}x)`,
              position: "insideBottomRight",
              fill: "#059669",
              fontSize: 11,
            }}
          />
        )}
        {plus1Sd !== null && (
          <ReferenceLine
            y={plus1Sd}
            stroke="#e11d48"
            strokeDasharray="4 4"
            label={{
              value: `+1 SD Rich (${plus1Sd.toFixed(1)}x)`,
              position: "insideTopLeft",
              fill: "#e11d48",
              fontSize: 11,
            }}
          />
        )}
      </LineChart>
    </ResponsiveContainer>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 text-center text-sm text-slate-500">
      {message}
    </div>
  );
}
