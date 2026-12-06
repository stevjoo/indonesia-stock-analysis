import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateDcfPerShare,
  calculateDdmPerShare,
  calculateGrahamNumber,
  calculateIntrinsicValuation,
  calculateScorecard,
  computeQuickValuation,
  computeValuationBands,
  DEFAULT_DCF_ASSUMPTIONS,
} from "../valuation";
import type { FinancialPeriod, PricePoint, StockScreenerRow } from "@/types/stock";

test("calculateGrahamNumber computes sqrt(22.5 * EPS * BVPS) and rejects non-positive inputs", () => {
  const val = calculateGrahamNumber(500, 2000);
  assert.ok(val !== null);
  assert.equal(Math.round(val), 4743);

  assert.equal(calculateGrahamNumber(-10, 2000), null);
  assert.equal(calculateGrahamNumber(500, 0), null);
  assert.equal(calculateGrahamNumber(null, 2000), null);
});

test("calculateDcfPerShare and calculateDdmPerShare return valid intrinsic estimates", () => {
  const dcf = calculateDcfPerShare(
    {
      fcf: 50_000_000_000_000,
      marketCap: 700_000_000_000_000,
      price: 6000,
      eps: 480,
      sector: "Finance",
      industry: "Major Banks",
    },
    DEFAULT_DCF_ASSUMPTIONS
  );
  assert.ok(dcf !== null && dcf > 0);

  const ddm = calculateDdmPerShare(330, 12, 4);
  assert.ok(ddm !== null);
  assert.equal(Math.round(ddm), 4290);

  // Invalid when discount rate <= growth
  assert.equal(calculateDdmPerShare(330, 4, 4), null);
});

test("computeQuickValuation identifies undervalued vs overvalued stocks", () => {
  const baseTemplate = {
    ticker: "TEST",
    name: "PT Test Tbk",
    sector: "Consumer Non-Cyclicals",
    industry: "Food",
    changePct: 0,
    volume: 100000,
    marketCap: 10_000_000_000_000,
    ps: 1.5,
    evEbitda: 8,
    roe: 20,
    roa: 10,
    roic: 15,
    der: 0.4,
    currentRatio: 2.0,
    dividendYield: 4.5,
    dps: 200,
    eps: 500,
    bvps: 2500,
    revenue: 5_000_000_000_000,
    netIncome: 1_000_000_000_000,
    fcf: 900_000_000_000,
    ebitda: 1_300_000_000_000,
    totalDebt: 500_000_000_000,
    totalEquity: 5_000_000_000_000,
    grossMargin: 40,
    operatingMargin: 25,
    netMargin: 20,
    revenueGrowthYoy: 12,
    netIncomeGrowthYoy: 16,
    epsGrowthYoy: 16,
    high52w: 7000,
    low52w: 3500,
    updatedAt: new Date().toISOString(),
  };

  const cheap = computeQuickValuation({
    ...baseTemplate,
    price: 3500,
    per: 7,
    pbv: 1.4,
  });
  assert.equal(cheap.verdict, "UNDERVALUED");
  assert.ok(cheap.marginOfSafety !== null && cheap.marginOfSafety >= 15);

  const expensive = computeQuickValuation({
    ...baseTemplate,
    price: 15000,
    per: 30,
    pbv: 6,
  });
  assert.equal(expensive.verdict, "OVERVALUED");
  assert.ok(expensive.marginOfSafety !== null && expensive.marginOfSafety < 0);
});

test("computeValuationBands and calculateIntrinsicValuation produce coherent bands & grades", () => {
  const prices: PricePoint[] = [
    { date: "2023-01-01", close: 4000 },
    { date: "2024-01-01", close: 5000 },
    { date: "2025-01-01", close: 6000 },
  ];
  const financials: FinancialPeriod[] = [
    {
      period: "2022",
      date: "2022-12-31",
      type: "annual",
      revenue: 100,
      grossProfit: 40,
      operatingIncome: 25,
      netIncome: 20,
      ebitda: 30,
      eps: 400,
      totalAssets: 200,
      totalLiabilities: 80,
      totalEquity: 120,
      totalDebt: 20,
      cashAndEquivalents: 30,
      operatingCashFlow: 25,
      capex: -5,
      freeCashFlow: 20,
      dividendsPaid: -10,
      sharesOutstanding: 1,
      bvps: 2000,
    },
    {
      period: "2024",
      date: "2024-12-31",
      type: "annual",
      revenue: 120,
      grossProfit: 50,
      operatingIncome: 30,
      netIncome: 25,
      ebitda: 35,
      eps: 500,
      totalAssets: 220,
      totalLiabilities: 80,
      totalEquity: 140,
      totalDebt: 20,
      cashAndEquivalents: 35,
      operatingCashFlow: 30,
      capex: -5,
      freeCashFlow: 25,
      dividendsPaid: -12,
      sharesOutstanding: 1,
      bvps: 2500,
    },
  ];

  const bands = computeValuationBands(prices, financials, 500, 2500);
  assert.equal(bands.points.length, 3);
  assert.ok(bands.meanPer !== null && bands.meanPer > 0);
  assert.ok(bands.meanPbv !== null && bands.meanPbv > 0);

  const row: StockScreenerRow = {
    ticker: "TEST",
    name: "PT Test Tbk",
    sector: "Technology",
    industry: "Software",
    price: 4000,
    changePct: 1,
    volume: 100000,
    marketCap: 10_000_000_000_000,
    per: 8,
    pbv: 1.6,
    ps: 2,
    evEbitda: 6,
    roe: 22,
    roa: 12,
    roic: 18,
    der: 0.2,
    currentRatio: 2.5,
    dividendYield: 5,
    dps: 200,
    eps: 500,
    bvps: 2500,
    revenue: 5_000_000_000_000,
    netIncome: 1_200_000_000_000,
    fcf: 1_000_000_000_000,
    ebitda: 1_500_000_000_000,
    totalDebt: 200_000_000_000,
    totalEquity: 2_500_000_000_000,
    grossMargin: 45,
    operatingMargin: 30,
    netMargin: 24,
    revenueGrowthYoy: 18,
    netIncomeGrowthYoy: 22,
    epsGrowthYoy: 22,
    high52w: 5500,
    low52w: 3200,
    grahamNumber: 5303,
    fairValue: 6000,
    marginOfSafety: 33,
    fundamentalScore: 90,
    fundamentalGrade: "A",
    verdict: "UNDERVALUED",
    updatedAt: new Date().toISOString(),
  };

  const scorecard = calculateScorecard(row, financials);
  assert.ok(scorecard.totalScore >= 80);
  assert.equal(scorecard.grade, "A");

  const intrinsic = calculateIntrinsicValuation(row, bands, DEFAULT_DCF_ASSUMPTIONS);
  assert.ok(intrinsic.compositeFairValue !== null && intrinsic.compositeFairValue > 4000);
  assert.equal(intrinsic.verdict, "UNDERVALUED");
});
