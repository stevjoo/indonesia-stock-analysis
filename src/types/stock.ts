export type ValuationVerdict =
  | "UNDERVALUED"
  | "FAIR"
  | "OVERVALUED"
  | "SPECULATIVE";

export interface StockScreenerRow {
  ticker: string;
  name: string;
  sector: string;
  industry: string;
  price: number;
  changePct: number | null;
  volume: number | null;
  marketCap: number | null;
  per: number | null;
  pbv: number | null;
  ps: number | null;
  evEbitda: number | null;
  roe: number | null; // percentage, e.g. 21.2 means 21.2%
  roa: number | null; // percentage
  roic: number | null; // percentage
  der: number | null; // ratio, e.g. 0.5 means 0.5x
  currentRatio: number | null;
  dividendYield: number | null; // percentage, e.g. 5.4 means 5.4%
  dps: number | null;
  eps: number | null;
  bvps: number | null;
  revenue: number | null;
  netIncome: number | null;
  fcf: number | null;
  ebitda: number | null;
  totalDebt: number | null;
  totalEquity: number | null;
  grossMargin: number | null; // percentage
  operatingMargin: number | null; // percentage
  netMargin: number | null; // percentage
  revenueGrowthYoy: number | null; // percentage
  netIncomeGrowthYoy: number | null; // percentage
  epsGrowthYoy: number | null; // percentage
  high52w: number | null;
  low52w: number | null;
  // Computed valuation & quality fields
  grahamNumber: number | null;
  fairValue: number | null;
  marginOfSafety: number | null; // percentage, positive = undervalued
  fundamentalScore: number; // 0 - 100
  fundamentalGrade: "A" | "B" | "C" | "D" | "E";
  verdict: ValuationVerdict;
  updatedAt: string;
}

export interface FinancialPeriod {
  period: string; // e.g. "2024" or "2025-Q3"
  date: string;
  type: "annual" | "quarterly";
  revenue: number | null;
  grossProfit: number | null;
  operatingIncome: number | null;
  netIncome: number | null;
  ebitda: number | null;
  eps: number | null;
  totalAssets: number | null;
  totalLiabilities: number | null;
  totalEquity: number | null;
  totalDebt: number | null;
  cashAndEquivalents: number | null;
  operatingCashFlow: number | null;
  capex: number | null;
  freeCashFlow: number | null;
  dividendsPaid: number | null;
  sharesOutstanding: number | null;
  bvps: number | null;
}

export interface PricePoint {
  date: string; // YYYY-MM-DD
  close: number;
  open?: number;
  high?: number;
  low?: number;
  volume?: number;
}

export interface ValuationBandPoint {
  date: string;
  price: number;
  per: number | null;
  pbv: number | null;
  epsUsed: number | null;
  bvpsUsed: number | null;
}

export interface ValuationBandStats {
  points: ValuationBandPoint[];
  meanPer: number | null;
  perStdDev: number | null;
  perMinus1Sd: number | null;
  perPlus1Sd: number | null;
  meanPbv: number | null;
  pbvStdDev: number | null;
  pbvMinus1Sd: number | null;
  pbvPlus1Sd: number | null;
}

export interface PillarScore {
  key: "profitability" | "solvency" | "growth" | "valuation";
  label: string;
  score: number; // 0 - 25
  maxScore: number; // 25
  highlights: string[];
}

export interface FundamentalScorecard {
  totalScore: number; // 0 - 100
  grade: "A" | "B" | "C" | "D" | "E";
  pillars: PillarScore[];
  strengths: string[];
  risks: string[];
}

export interface DcfAssumptions {
  growthRatePct: number; // e.g., 10
  discountRatePct: number; // e.g., 12
  terminalGrowthPct: number; // e.g., 3
  projectionYears: number; // e.g., 5
  targetMosPct: number; // e.g., 25
}

export interface IntrinsicValuation {
  currentPrice: number;
  grahamNumber: number | null;
  historicalPerFairValue: number | null;
  historicalPbvFairValue: number | null;
  dcfFairValue: number | null;
  ddmFairValue: number | null;
  compositeFairValue: number | null;
  marginOfSafetyPct: number | null;
  maxBuyPrice20: number | null;
  maxBuyPrice30: number | null;
  verdict: ValuationVerdict;
  verdictLabel: string;
  verdictDescription: string;
  methodsUsed: string[];
}

export interface CompanyProfile {
  summary: string | null;
  website: string | null;
  employees: number | null;
  city: string | null;
  address: string | null;
}

export interface StockDetailData {
  stock: StockScreenerRow;
  profile: CompanyProfile;
  annualFinancials: FinancialPeriod[];
  quarterlyFinancials: FinancialPeriod[];
  priceHistory5Y: PricePoint[];
  priceHistory1Y: PricePoint[];
  bands: ValuationBandStats;
  scorecard: FundamentalScorecard;
  intrinsic: IntrinsicValuation;
  dataSources: string[];
}

export interface WatchlistItem {
  ticker: string;
  name: string;
  targetBuyPrice: number | null;
  thesisNote: string;
  addedAt: string;
  updatedAt: string;
}
