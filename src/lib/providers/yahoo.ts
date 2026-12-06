import YahooFinance from "yahoo-finance2";
import { sanitizeNumber } from "@/lib/format";
import type { CompanyProfile, FinancialPeriod, PricePoint } from "@/types/stock";

const yf = new YahooFinance({
  suppressNotices: ["yahooSurvey"],
});

export interface YahooStockBundle {
  price: number | null;
  changePct: number | null;
  volume: number | null;
  marketCap: number | null;
  name: string | null;
  sector: string | null;
  industry: string | null;
  per: number | null;
  pbv: number | null;
  roe: number | null;
  roa: number | null;
  der: number | null;
  currentRatio: number | null;
  dividendYield: number | null;
  dps: number | null;
  eps: number | null;
  bvps: number | null;
  high52w: number | null;
  low52w: number | null;
  grossMargin: number | null;
  operatingMargin: number | null;
  netMargin: number | null;
  revenueGrowthYoy: number | null;
  netIncomeGrowthYoy: number | null;
  fcf: number | null;
  ebitda: number | null;
  revenue: number | null;
  netIncome: number | null;
  profile: CompanyProfile;
  annualFinancials: FinancialPeriod[];
  quarterlyFinancials: FinancialPeriod[];
  priceHistory5Y: PricePoint[];
  priceHistory1Y: PricePoint[];
}

function toNumber(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function toPct(v: unknown): number | null {
  const n = toNumber(v);
  return n !== null ? n * 100 : null;
}

function mapFundamentalsRow(
  item: Record<string, unknown>,
  type: "annual" | "quarterly"
): FinancialPeriod | null {
  const rawDate = item.date;
  const dateObj =
    rawDate instanceof Date ? rawDate : typeof rawDate === "string" ? new Date(rawDate) : null;
  if (!dateObj || Number.isNaN(dateObj.getTime())) return null;

  const isoDate = dateObj.toISOString().slice(0, 10);
  const year = dateObj.getUTCFullYear();
  const month = dateObj.getUTCMonth() + 1;
  const period =
    type === "annual"
      ? String(year)
      : `${year}-Q${Math.min(4, Math.max(1, Math.ceil(month / 3)))}`;

  const revenue = toNumber(item.totalRevenue) ?? toNumber(item.operatingRevenue);
  const grossProfit = toNumber(item.grossProfit);
  const operatingIncome = toNumber(item.operatingIncome);
  const netIncome =
    toNumber(item.netIncome) ??
    toNumber(item.netIncomeCommonStockholders) ??
    toNumber(item.netIncomeContinuousOperations);
  const ebitda = toNumber(item.EBITDA) ?? toNumber(item.ebitda) ?? toNumber(item.normalizedEBITDA);
  const eps = toNumber(item.basicEPS) ?? toNumber(item.dilutedEPS);
  const totalAssets = toNumber(item.totalAssets);
  const totalEquity =
    toNumber(item.stockholdersEquity) ??
    toNumber(item.commonStockEquity) ??
    toNumber(item.totalEquityGrossMinorityInterest);
  const totalLiabilities =
    toNumber(item.totalLiabilitiesNetMinorityInterest) ??
    (totalAssets !== null && totalEquity !== null ? totalAssets - totalEquity : null);
  const totalDebt = toNumber(item.totalDebt);
  const cashAndEquivalents =
    toNumber(item.cashAndCashEquivalents) ?? toNumber(item.cashCashEquivalentsAndShortTermInvestments);
  const operatingCashFlow = toNumber(item.operatingCashFlow);
  const capex = toNumber(item.capitalExpenditure);
  const freeCashFlow =
    toNumber(item.freeCashFlow) ??
    (operatingCashFlow !== null && capex !== null ? operatingCashFlow + capex : null);
  const dividendsPaid = toNumber(item.cashDividendsPaid);
  const sharesOutstanding =
    toNumber(item.ordinarySharesNumber) ?? toNumber(item.shareIssued) ?? toNumber(item.basicAverageShares);
  const bvps =
    totalEquity !== null && sharesOutstanding !== null && sharesOutstanding > 0
      ? totalEquity / sharesOutstanding
      : null;

  const hasAny =
    revenue !== null ||
    netIncome !== null ||
    totalAssets !== null ||
    totalEquity !== null ||
    operatingCashFlow !== null ||
    freeCashFlow !== null;

  if (!hasAny) return null;

  return {
    period,
    date: isoDate,
    type,
    revenue,
    grossProfit,
    operatingIncome,
    netIncome,
    ebitda,
    eps,
    totalAssets,
    totalLiabilities,
    totalEquity,
    totalDebt,
    cashAndEquivalents,
    operatingCashFlow,
    capex,
    freeCashFlow,
    dividendsPaid,
    sharesOutstanding,
    bvps,
  };
}

export async function fetchYahooStockBundle(ticker: string): Promise<YahooStockBundle | null> {
  const symbol = ticker.toUpperCase().endsWith(".JK")
    ? ticker.toUpperCase()
    : `${ticker.toUpperCase()}.JK`;

  const fiveYearsAgo = new Date();
  fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5);
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const twoYearsAgo = new Date();
  twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);

  try {
    const [quoteRes, summaryRes, annualRes, quarterlyRes, chart5YRes, chart1YRes] =
      await Promise.allSettled([
        yf.quote(symbol),
        yf.quoteSummary(symbol, {
          modules: [
            "assetProfile",
            "financialData",
            "defaultKeyStatistics",
            "summaryDetail",
            "price",
          ],
        }),
        yf.fundamentalsTimeSeries(symbol, {
          period1: fiveYearsAgo.toISOString().slice(0, 10),
          type: "annual",
          module: "all",
        }),
        yf.fundamentalsTimeSeries(symbol, {
          period1: twoYearsAgo.toISOString().slice(0, 10),
          type: "quarterly",
          module: "all",
        }),
        yf.chart(symbol, {
          period1: fiveYearsAgo.toISOString().slice(0, 10),
          interval: "1wk",
        }),
        yf.chart(symbol, {
          period1: oneYearAgo.toISOString().slice(0, 10),
          interval: "1d",
        }),
      ]);

    const quote = quoteRes.status === "fulfilled" ? quoteRes.value : null;
    const summary = summaryRes.status === "fulfilled" ? summaryRes.value : null;
    const annualRaw = annualRes.status === "fulfilled" ? annualRes.value : [];
    const quarterlyRaw = quarterlyRes.status === "fulfilled" ? quarterlyRes.value : [];
    const chart5Y = chart5YRes.status === "fulfilled" ? chart5YRes.value : null;
    const chart1Y = chart1YRes.status === "fulfilled" ? chart1YRes.value : null;

    if (!quote && !summary && (!chart5Y || chart5Y.quotes.length === 0)) {
      return null;
    }

    const finData = summary?.financialData;
    const keyStats = summary?.defaultKeyStatistics;
    const sumDetail = summary?.summaryDetail;
    const assetProfile = summary?.assetProfile;
    const priceMod = summary?.price;

    const annualFinancials = (annualRaw as unknown as Record<string, unknown>[])
      .map((item) => mapFundamentalsRow(item, "annual"))
      .filter((x): x is FinancialPeriod => x !== null)
      .sort((a, b) => a.date.localeCompare(b.date));

    const quarterlyFinancials = (quarterlyRaw as unknown as Record<string, unknown>[])
      .map((item) => mapFundamentalsRow(item, "quarterly"))
      .filter((x): x is FinancialPeriod => x !== null)
      .sort((a, b) => a.date.localeCompare(b.date));

    const mapQuotes = (
      quotes: Array<{
        date: Date;
        close: number | null;
        open?: number | null;
        high?: number | null;
        low?: number | null;
        volume?: number | null;
      }>
    ): PricePoint[] =>
      quotes
        .filter((q) => q.close !== null && Number.isFinite(q.close))
        .map((q) => ({
          date: new Date(q.date).toISOString().slice(0, 10),
          close: q.close as number,
          open: sanitizeNumber(q.open) ?? undefined,
          high: sanitizeNumber(q.high) ?? undefined,
          low: sanitizeNumber(q.low) ?? undefined,
          volume: sanitizeNumber(q.volume) ?? undefined,
        }));

    const priceHistory5Y = chart5Y?.quotes ? mapQuotes(chart5Y.quotes) : [];
    const priceHistory1Y = chart1Y?.quotes ? mapQuotes(chart1Y.quotes) : [];

    // Yahoo debtToEquity is in percentage (e.g. 21.5 means 0.215x)
    const rawYahooDe = toNumber(finData?.debtToEquity);
    const der = rawYahooDe !== null ? rawYahooDe / 100 : null;

    const rawDivYield = toNumber(sumDetail?.dividendYield);
    const dividendYield =
      rawDivYield !== null ? (rawDivYield < 1 ? rawDivYield * 100 : rawDivYield) : null;

    return {
      price:
        toNumber(quote?.regularMarketPrice) ??
        toNumber(priceMod?.regularMarketPrice) ??
        toNumber(finData?.currentPrice),
      changePct: toNumber(quote?.regularMarketChangePercent),
      volume: toNumber(quote?.regularMarketVolume) ?? toNumber(sumDetail?.volume),
      marketCap: toNumber(quote?.marketCap) ?? toNumber(sumDetail?.marketCap),
      name: quote?.longName ?? quote?.shortName ?? priceMod?.longName ?? null,
      sector: assetProfile?.sector ?? null,
      industry: assetProfile?.industry ?? null,
      per: toNumber(quote?.trailingPE) ?? toNumber(sumDetail?.trailingPE),
      pbv: toNumber(quote?.priceToBook) ?? toNumber(keyStats?.priceToBook),
      roe: toPct(finData?.returnOnEquity),
      roa: toPct(finData?.returnOnAssets),
      der,
      currentRatio: toNumber(finData?.currentRatio),
      dividendYield,
      dps: toNumber(sumDetail?.dividendRate),
      eps: toNumber(quote?.epsTrailingTwelveMonths) ?? toNumber(keyStats?.trailingEps),
      bvps: toNumber(keyStats?.bookValue),
      high52w: toNumber(quote?.fiftyTwoWeekHigh) ?? toNumber(sumDetail?.fiftyTwoWeekHigh),
      low52w: toNumber(quote?.fiftyTwoWeekLow) ?? toNumber(sumDetail?.fiftyTwoWeekLow),
      grossMargin: toPct(finData?.grossMargins),
      operatingMargin: toPct(finData?.operatingMargins),
      netMargin: toPct(finData?.profitMargins),
      revenueGrowthYoy: toPct(finData?.revenueGrowth),
      netIncomeGrowthYoy: toPct(finData?.earningsGrowth),
      fcf: toNumber(finData?.freeCashflow),
      ebitda: toNumber(finData?.ebitda),
      revenue: toNumber(finData?.totalRevenue),
      netIncome: toNumber(keyStats?.netIncomeToCommon),
      profile: {
        summary: assetProfile?.longBusinessSummary ?? null,
        website: assetProfile?.website ?? null,
        employees: toNumber(assetProfile?.fullTimeEmployees),
        city: assetProfile?.city ?? null,
        address: assetProfile?.address1 ?? null,
      },
      annualFinancials,
      quarterlyFinancials,
      priceHistory5Y,
      priceHistory1Y,
    };
  } catch (err) {
    console.warn(`Yahoo Finance fetch failed for ${symbol}:`, err);
    return null;
  }
}
