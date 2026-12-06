import type {
  DcfAssumptions,
  FinancialPeriod,
  FundamentalScorecard,
  IntrinsicValuation,
  PillarScore,
  PricePoint,
  StockScreenerRow,
  ValuationBandPoint,
  ValuationBandStats,
  ValuationVerdict,
} from "@/types/stock";

export const DEFAULT_DCF_ASSUMPTIONS: DcfAssumptions = {
  growthRatePct: 8,
  discountRatePct: 12,
  terminalGrowthPct: 3,
  projectionYears: 5,
  targetMosPct: 25,
};

function isFinancialSector(
  sector: string | null | undefined,
  industry: string | null | undefined
): boolean {
  const s = `${sector ?? ""} ${industry ?? ""}`.toLowerCase();
  return (
    s.includes("finance") ||
    s.includes("bank") ||
    s.includes("insurance") ||
    s.includes("financial")
  );
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function meanAndStdDev(values: number[]): {
  mean: number | null;
  stdDev: number | null;
} {
  if (values.length === 0) return { mean: null, stdDev: null };
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  if (values.length === 1) return { mean, stdDev: 0 };
  const variance =
    values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return { mean, stdDev: Math.sqrt(variance) };
}

/**
 * Graham Number = sqrt(22.5 * EPS * BVPS).
 * Valid only when both EPS > 0 and BVPS > 0.
 */
export function calculateGrahamNumber(
  eps: number | null,
  bvps: number | null
): number | null {
  if (eps === null || bvps === null || eps <= 0 || bvps <= 0) return null;
  const val = Math.sqrt(22.5 * eps * bvps);
  return Number.isFinite(val) ? val : null;
}

/**
 * Computes a 2-stage DCF intrinsic value per share using FCF per share
 * (falling back to 80% of EPS for banks or companies without FCF).
 */
export function calculateDcfPerShare(
  stock: Pick<
    StockScreenerRow,
    "fcf" | "marketCap" | "price" | "eps" | "sector" | "industry"
  >,
  assumptions: DcfAssumptions = DEFAULT_DCF_ASSUMPTIONS
): number | null {
  const { growthRatePct, discountRatePct, terminalGrowthPct, projectionYears } =
    assumptions;
  const g = growthRatePct / 100;
  const r = discountRatePct / 100;
  const tg = terminalGrowthPct / 100;

  if (r <= tg || r <= 0 || projectionYears < 1) return null;

  let baseCashFlowPerShare: number | null = null;
  const isFin = isFinancialSector(stock.sector, stock.industry);

  if (
    !isFin &&
    stock.fcf !== null &&
    stock.fcf > 0 &&
    stock.marketCap !== null &&
    stock.marketCap > 0 &&
    stock.price > 0
  ) {
    const impliedShares = stock.marketCap / stock.price;
    if (impliedShares > 0) {
      baseCashFlowPerShare = stock.fcf / impliedShares;
    }
  } else if (stock.eps !== null && stock.eps > 0) {
    baseCashFlowPerShare = stock.eps * 0.8;
  }

  if (baseCashFlowPerShare === null || baseCashFlowPerShare <= 0) return null;

  let pvSum = 0;
  let projectedCf = baseCashFlowPerShare;
  for (let year = 1; year <= projectionYears; year++) {
    projectedCf = projectedCf * (1 + g);
    pvSum += projectedCf / (1 + r) ** year;
  }

  const terminalValue = (projectedCf * (1 + tg)) / (r - tg);
  const pvTerminal = terminalValue / (1 + r) ** projectionYears;
  const total = pvSum + pvTerminal;

  return Number.isFinite(total) && total > 0 ? total : null;
}

/**
 * Gordon Growth Dividend Discount Model (DDM) for dividend-paying equities.
 */
export function calculateDdmPerShare(
  dps: number | null,
  discountRatePct = 12,
  dividendGrowthPct = 4
): number | null {
  if (dps === null || dps <= 0) return null;
  const r = discountRatePct / 100;
  const g = dividendGrowthPct / 100;
  if (r <= g) return null;
  const val = (dps * (1 + g)) / (r - g);
  return Number.isFinite(val) && val > 0 ? val : null;
}

/**
 * Screener-level intrinsic value & verdict across all IDX equities.
 */
export function computeQuickValuation(
  stock: Omit<
    StockScreenerRow,
    | "grahamNumber"
    | "fairValue"
    | "marginOfSafety"
    | "fundamentalScore"
    | "fundamentalGrade"
    | "verdict"
  >
): {
  grahamNumber: number | null;
  fairValue: number | null;
  marginOfSafety: number | null;
  verdict: ValuationVerdict;
} {
  const grahamNumber = calculateGrahamNumber(stock.eps, stock.bvps);
  const isFin = isFinancialSector(stock.sector, stock.industry);

  let justifiedPerMultiple = 11;
  if (stock.roe !== null) {
    if (stock.roe >= 20) justifiedPerMultiple = 15;
    else if (stock.roe >= 15) justifiedPerMultiple = 13;
    else if (stock.roe >= 10) justifiedPerMultiple = 10.5;
    else if (stock.roe > 0) justifiedPerMultiple = 8;
  }
  const earningsFairValue =
    stock.eps !== null && stock.eps > 0 ? stock.eps * justifiedPerMultiple : null;

  const justifiedPbv =
    stock.roe !== null && stock.roe > 0
      ? clamp(stock.roe / 11, 0.7, isFin ? 2.8 : 2.5)
      : null;
  const bookFairValue =
    stock.bvps !== null && stock.bvps > 0 && justifiedPbv !== null
      ? stock.bvps * justifiedPbv
      : null;

  const dcfValue = calculateDcfPerShare(stock, DEFAULT_DCF_ASSUMPTIONS);

  const candidates = [
    grahamNumber,
    earningsFairValue,
    bookFairValue,
    dcfValue,
  ].filter((v): v is number => v !== null && Number.isFinite(v) && v > 0);

  const fairValue = median(candidates);
  const marginOfSafety =
    fairValue !== null && stock.price > 0
      ? ((fairValue - stock.price) / fairValue) * 100
      : null;

  let verdict: ValuationVerdict = "SPECULATIVE";
  if (marginOfSafety !== null && (stock.eps === null || stock.eps > 0)) {
    if (marginOfSafety >= 15) verdict = "UNDERVALUED";
    else if (marginOfSafety >= -10) verdict = "FAIR";
    else verdict = "OVERVALUED";
  } else if (stock.eps !== null && stock.eps <= 0) {
    verdict = "SPECULATIVE";
  }

  return {
    grahamNumber,
    fairValue,
    marginOfSafety,
    verdict,
  };
}

/**
 * Strict 4-Pillar Fundamental Scorecard (0 - 100) tailored for IDX stocks.
 * Starts from 0 (no free baseline points) so >= 75 (Grade A) is genuinely selective.
 */
export function calculateScorecard(
  stock: Pick<
    StockScreenerRow,
    | "sector"
    | "industry"
    | "marketCap"
    | "eps"
    | "roe"
    | "roa"
    | "roic"
    | "grossMargin"
    | "netMargin"
    | "operatingMargin"
    | "der"
    | "currentRatio"
    | "fcf"
    | "netIncome"
    | "revenueGrowthYoy"
    | "netIncomeGrowthYoy"
    | "epsGrowthYoy"
    | "per"
    | "pbv"
    | "dividendYield"
    | "marginOfSafety"
  >,
  annualFinancials: FinancialPeriod[] = []
): FundamentalScorecard {
  const isFin = isFinancialSector(stock.sector, stock.industry);
  const strengths: string[] = [];
  const risks: string[] = [];
  const isProfitable =
    (stock.eps === null || stock.eps > 0) &&
    (stock.netIncome === null || stock.netIncome > 0);

  // 1. Profitability (0 - 25, starts from 0)
  let profScore = 0;
  const profHighlights: string[] = [];
  if (stock.roe !== null) {
    if (stock.roe >= 22) {
      profScore += 10;
      strengths.push(
        `Exceptional ROE (${stock.roe.toFixed(1)}%) — highly capital-efficient.`
      );
    } else if (stock.roe >= 17) {
      profScore += 8;
      strengths.push(`Strong ROE (${stock.roe.toFixed(1)}%).`);
    } else if (stock.roe >= 13) {
      profScore += 6;
    } else if (stock.roe >= 9) {
      profScore += 3;
    } else if (stock.roe > 0) {
      profScore += 1;
      risks.push(
        `Low ROE (${stock.roe.toFixed(1)}%) — below typical cost of equity.`
      );
    } else {
      risks.push(`Negative ROE (${stock.roe.toFixed(1)}%) — company is loss-making.`);
    }
    profHighlights.push(`ROE ${stock.roe.toFixed(1)}%`);
  }

  if (stock.netMargin !== null) {
    if (isFin) {
      if (stock.netMargin >= 35) {
        profScore += 7;
        strengths.push(
          `High banking net margin (${stock.netMargin.toFixed(1)}%).`
        );
      } else if (stock.netMargin >= 25) profScore += 5;
      else if (stock.netMargin >= 15) profScore += 3;
      else if (stock.netMargin > 0) profScore += 1;
      else risks.push(`Negative net margin (${stock.netMargin.toFixed(1)}%).`);
    } else {
      if (stock.netMargin >= 20) {
        profScore += 7;
        strengths.push(
          `Wide net margin (${stock.netMargin.toFixed(1)}%) indicating strong pricing power.`
        );
      } else if (stock.netMargin >= 12) profScore += 5;
      else if (stock.netMargin >= 6) profScore += 3;
      else if (stock.netMargin > 0) profScore += 1;
      else risks.push(`Negative net margin (${stock.netMargin.toFixed(1)}%).`);
    }
    profHighlights.push(`Net Margin ${stock.netMargin.toFixed(1)}%`);
  }

  if (stock.roa !== null) {
    if (isFin) {
      if (stock.roa >= 2.5) profScore += 5;
      else if (stock.roa >= 1.8) profScore += 4;
      else if (stock.roa >= 1.2) profScore += 2;
      else if (stock.roa > 0) profScore += 1;
    } else {
      if (stock.roa >= 10) profScore += 5;
      else if (stock.roa >= 6) profScore += 3;
      else if (stock.roa >= 3) profScore += 2;
      else if (stock.roa > 0) profScore += 1;
    }
    profHighlights.push(`ROA ${stock.roa.toFixed(1)}%`);
  }

  if (isFin) {
    if (stock.operatingMargin !== null && stock.operatingMargin >= 45) profScore += 3;
    else if (stock.operatingMargin !== null && stock.operatingMargin >= 30) profScore += 2;
  } else {
    if (stock.roic !== null && stock.roic >= 15) profScore += 3;
    else if (stock.roic !== null && stock.roic >= 10) profScore += 2;
    else if (stock.grossMargin !== null && stock.grossMargin >= 35) profScore += 2;
  }

  if (!isProfitable) {
    profScore = Math.min(profScore, 4);
  }
  profScore = clamp(Math.round(profScore), 0, 25);

  // 2. Solvency & Financial Health (0 - 25, starts from 0)
  let solvScore = 0;
  const solvHighlights: string[] = [];
  if (!isFin) {
    if (stock.der !== null) {
      if (stock.der <= 0.3) {
        solvScore += 9;
        strengths.push(
          `Conservative balance sheet (DER ${stock.der.toFixed(2)}x).`
        );
      } else if (stock.der <= 0.6) {
        solvScore += 7;
      } else if (stock.der <= 1.0) {
        solvScore += 5;
      } else if (stock.der <= 1.5) {
        solvScore += 2;
      } else if (stock.der > 2.2) {
        solvScore -= 3;
        risks.push(`High leverage risk (DER ${stock.der.toFixed(2)}x).`);
      } else {
        risks.push(`Elevated debt-to-equity ratio (DER ${stock.der.toFixed(2)}x).`);
      }
      solvHighlights.push(`DER ${stock.der.toFixed(2)}x`);
    }

    if (stock.currentRatio !== null) {
      if (stock.currentRatio >= 2.0) solvScore += 6;
      else if (stock.currentRatio >= 1.5) solvScore += 4;
      else if (stock.currentRatio >= 1.1) solvScore += 2;
      else
        risks.push(
          `Tight short-term liquidity (Current Ratio ${stock.currentRatio.toFixed(2)}x).`
        );
      solvHighlights.push(`CR ${stock.currentRatio.toFixed(2)}x`);
    }

    if (stock.fcf !== null) {
      if (
        stock.fcf > 0 &&
        stock.netIncome !== null &&
        stock.netIncome > 0 &&
        stock.fcf >= stock.netIncome * 0.7
      ) {
        solvScore += 7;
        solvHighlights.push("Strong FCF (≥70% of NI)");
      } else if (stock.fcf > 0) {
        solvScore += 4;
        solvHighlights.push("Positive FCF");
      } else {
        if (stock.netIncome !== null && stock.netIncome > 0) {
          solvScore -= 2;
        }
        risks.push("Negative Free Cash Flow (FCF).");
      }
    }

    if (stock.marketCap !== null) {
      if (stock.marketCap >= 10e12) solvScore += 3;
      else if (stock.marketCap >= 2e12) solvScore += 2;
      else if (stock.marketCap >= 500e9) solvScore += 1;
    }
  } else {
    if (stock.roa !== null) {
      if (stock.roa >= 2.5) {
        solvScore += 9;
        solvHighlights.push(`Strong Bank ROA (${stock.roa.toFixed(2)}%)`);
      } else if (stock.roa >= 1.8) {
        solvScore += 7;
        solvHighlights.push(`Healthy Bank ROA (${stock.roa.toFixed(2)}%)`);
      } else if (stock.roa >= 1.2) {
        solvScore += 4;
      } else if (stock.roa >= 0.6) {
        solvScore += 2;
      } else {
        risks.push("Low return on assets for the financial sector.");
      }
    }

    if (stock.der !== null) {
      if (stock.der <= 0.5) solvScore += 5;
      else if (stock.der <= 1.5) solvScore += 3;
      else if (stock.der <= 3.0) solvScore += 1;
      solvHighlights.push(`DER ${stock.der.toFixed(2)}x`);
    }

    if (stock.fcf !== null && stock.fcf > 0) {
      solvScore += 6;
      solvHighlights.push("Positive cash flow");
    } else if (isProfitable) {
      solvScore += 2;
    }

    if (stock.marketCap !== null) {
      if (stock.marketCap >= 50e12) solvScore += 5;
      else if (stock.marketCap >= 10e12) solvScore += 3;
      else if (stock.marketCap >= 2e12) solvScore += 1;
    }
  }
  solvScore = clamp(Math.round(solvScore), 0, 25);

  // 3. Growth & Consistency (0 - 25, starts from 0)
  let growthScore = 0;
  const growthHighlights: string[] = [];
  if (stock.revenueGrowthYoy !== null) {
    if (stock.revenueGrowthYoy >= 20) growthScore += 8;
    else if (stock.revenueGrowthYoy >= 10) growthScore += 6;
    else if (stock.revenueGrowthYoy >= 4) growthScore += 4;
    else if (stock.revenueGrowthYoy >= 0) growthScore += 2;
    else
      risks.push(
        `Revenue declined ${stock.revenueGrowthYoy.toFixed(1)}% YoY.`
      );
    growthHighlights.push(
      `Rev ${stock.revenueGrowthYoy > 0 ? "+" : ""}${stock.revenueGrowthYoy.toFixed(1)}%`
    );
  }

  if (stock.netIncomeGrowthYoy !== null) {
    let niPts = 0;
    if (stock.netIncomeGrowthYoy >= 20) {
      niPts = 9;
      if (stock.netMargin !== null && stock.netMargin >= 5) {
        strengths.push(
          `Strong net income growth (${stock.netIncomeGrowthYoy > 0 ? "+" : ""}${stock.netIncomeGrowthYoy.toFixed(1)}% YoY).`
        );
      }
    } else if (stock.netIncomeGrowthYoy >= 10) niPts = 7;
    else if (stock.netIncomeGrowthYoy >= 3) niPts = 4;
    else if (stock.netIncomeGrowthYoy >= 0) niPts = 2;
    else
      risks.push(
        `Net income contracted (${stock.netIncomeGrowthYoy.toFixed(1)}% YoY).`
      );

    // Prevent extreme YoY percentages from tiny/near-zero profit margins inflating the score
    if (stock.netMargin !== null && stock.netMargin < 2) {
      niPts = Math.min(niPts, 3);
    }
    growthScore += niPts;
    growthHighlights.push(
      `NI ${stock.netIncomeGrowthYoy > 0 ? "+" : ""}${stock.netIncomeGrowthYoy.toFixed(1)}%`
    );
  }

  if (annualFinancials.length >= 3) {
    const sorted = [...annualFinancials].sort((a, b) =>
      a.period.localeCompare(b.period)
    );
    const allPositive = sorted.every(
      (f) => f.netIncome !== null && f.netIncome > 0
    );
    const first = sorted[0]?.netIncome;
    const last = sorted[sorted.length - 1]?.netIncome;
    if (allPositive && first && last && last > first) {
      growthScore += 5;
      growthHighlights.push("Multi-year earnings uptrend");
    } else if (allPositive) {
      growthScore += 3;
      growthHighlights.push("Consistently profitable");
    }
  } else if (stock.epsGrowthYoy !== null) {
    if (stock.epsGrowthYoy >= 12) growthScore += 4;
    else if (stock.epsGrowthYoy >= 3) growthScore += 2;
  }

  if (
    stock.revenueGrowthYoy !== null &&
    stock.revenueGrowthYoy > 0 &&
    stock.netIncomeGrowthYoy !== null &&
    stock.netIncomeGrowthYoy > 0
  ) {
    growthScore += 3;
  }
  growthScore = clamp(Math.round(growthScore), 0, 25);

  // 4. Valuation & Yield (0 - 25, starts from 0, guarded against value traps)
  let valScore = 0;
  const valHighlights: string[] = [];
  const qualityEnoughForValue =
    stock.roe !== null && stock.roe >= 8 && isProfitable;

  if (stock.per !== null && stock.per > 0 && isProfitable) {
    if (stock.per <= 8) valScore += 8;
    else if (stock.per <= 12) valScore += 6;
    else if (stock.per <= 16) valScore += 4;
    else if (stock.per <= 22) valScore += 2;
    else
      risks.push(
        `Elevated PER (${stock.per.toFixed(1)}x) — valuation is relatively rich.`
      );
    valHighlights.push(`PER ${stock.per.toFixed(1)}x`);
  } else if (stock.per !== null && stock.per < 0) {
    risks.push("Negative PER due to net losses.");
  }

  if (stock.pbv !== null && stock.pbv > 0) {
    let pbvPts = 0;
    if (stock.pbv <= 1.0) pbvPts = 6;
    else if (stock.pbv <= 1.6) pbvPts = 4;
    else if (stock.pbv <= 2.5) pbvPts = 2;
    else if (stock.pbv > 4.0)
      risks.push(`Premium PBV (${stock.pbv.toFixed(2)}x).`);

    if (!qualityEnoughForValue) {
      pbvPts = Math.min(pbvPts, 2);
    }
    valScore += pbvPts;
    valHighlights.push(`PBV ${stock.pbv.toFixed(2)}x`);
  }

  if (stock.dividendYield !== null && stock.dividendYield > 0 && isProfitable) {
    if (stock.dividendYield >= 6) {
      valScore += 6;
      strengths.push(
        `High dividend yield (${stock.dividendYield.toFixed(2)}%) provides strong income cushion.`
      );
    } else if (stock.dividendYield >= 4) {
      valScore += 4;
      strengths.push(
        `Attractive dividend yield (${stock.dividendYield.toFixed(2)}%).`
      );
    } else if (stock.dividendYield >= 2) {
      valScore += 2;
    } else {
      valScore += 1;
    }
    valHighlights.push(`Div ${stock.dividendYield.toFixed(2)}%`);
  }

  if (stock.marginOfSafety !== null && qualityEnoughForValue) {
    if (stock.marginOfSafety >= 30) valScore += 5;
    else if (stock.marginOfSafety >= 15) valScore += 4;
    else if (stock.marginOfSafety >= 0) valScore += 2;
  }
  valScore = clamp(Math.round(valScore), 0, 25);

  const totalScore = clamp(
    profScore + solvScore + growthScore + valScore,
    0,
    100
  );
  let grade: FundamentalScorecard["grade"] = "C";
  if (totalScore >= 75) grade = "A";
  else if (totalScore >= 60) grade = "B";
  else if (totalScore >= 45) grade = "C";
  else if (totalScore >= 30) grade = "D";
  else grade = "E";

  const pillars: PillarScore[] = [
    {
      key: "profitability",
      label: "Profitability",
      score: profScore,
      maxScore: 25,
      highlights: profHighlights,
    },
    {
      key: "solvency",
      label: "Financial Health & Solvency",
      score: solvScore,
      maxScore: 25,
      highlights: solvHighlights,
    },
    {
      key: "growth",
      label: "Growth & Consistency",
      score: growthScore,
      maxScore: 25,
      highlights: growthHighlights,
    },
    {
      key: "valuation",
      label: "Valuation & Yield",
      score: valScore,
      maxScore: 25,
      highlights: valHighlights,
    },
  ];

  return {
    totalScore,
    grade,
    pillars,
    strengths: strengths.slice(0, 5),
    risks: risks.slice(0, 5),
  };
}

/**
 * Builds historical PER and PBV valuation bands from price history + annual EPS/BVPS.
 */
export function computeValuationBands(
  priceHistory: PricePoint[],
  annualFinancials: FinancialPeriod[],
  fallbackEps: number | null,
  fallbackBvps: number | null
): ValuationBandStats {
  const sortedFin = [...annualFinancials].sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const points: ValuationBandPoint[] = priceHistory.map((pt) => {
    let matched: FinancialPeriod | undefined;
    for (const f of sortedFin) {
      if (f.date <= pt.date) matched = f;
    }
    if (!matched && sortedFin.length > 0) {
      matched = sortedFin[0];
    }

    const epsUsed = matched?.eps ?? fallbackEps;
    const bvpsUsed = matched?.bvps ?? fallbackBvps;

    const per = epsUsed !== null && epsUsed > 0 ? pt.close / epsUsed : null;
    const pbv = bvpsUsed !== null && bvpsUsed > 0 ? pt.close / bvpsUsed : null;

    return {
      date: pt.date,
      price: pt.close,
      per: per !== null && per > 0 && per < 150 ? per : null,
      pbv: pbv !== null && pbv > 0 && pbv < 30 ? pbv : null,
      epsUsed,
      bvpsUsed,
    };
  });

  const validPers = points
    .map((p) => p.per)
    .filter((v): v is number => v !== null);
  const validPbvs = points
    .map((p) => p.pbv)
    .filter((v): v is number => v !== null);

  const perStats = meanAndStdDev(validPers);
  const pbvStats = meanAndStdDev(validPbvs);

  return {
    points,
    meanPer: perStats.mean,
    perStdDev: perStats.stdDev,
    perMinus1Sd:
      perStats.mean !== null && perStats.stdDev !== null
        ? Math.max(1, perStats.mean - perStats.stdDev)
        : null,
    perPlus1Sd:
      perStats.mean !== null && perStats.stdDev !== null
        ? perStats.mean + perStats.stdDev
        : null,
    meanPbv: pbvStats.mean,
    pbvStdDev: pbvStats.stdDev,
    pbvMinus1Sd:
      pbvStats.mean !== null && pbvStats.stdDev !== null
        ? Math.max(0.2, pbvStats.mean - pbvStats.stdDev)
        : null,
    pbvPlus1Sd:
      pbvStats.mean !== null && pbvStats.stdDev !== null
        ? pbvStats.mean + pbvStats.stdDev
        : null,
  };
}

/**
 * Full multi-method intrinsic valuation for the stock detail simulator.
 */
export function calculateIntrinsicValuation(
  stock: StockScreenerRow,
  bands: ValuationBandStats,
  assumptions: DcfAssumptions = DEFAULT_DCF_ASSUMPTIONS
): IntrinsicValuation {
  const grahamNumber = calculateGrahamNumber(stock.eps, stock.bvps);
  const historicalPerFairValue =
    bands.meanPer !== null && stock.eps !== null && stock.eps > 0
      ? bands.meanPer * stock.eps
      : null;
  const historicalPbvFairValue =
    bands.meanPbv !== null && stock.bvps !== null && stock.bvps > 0
      ? bands.meanPbv * stock.bvps
      : null;
  const dcfFairValue = calculateDcfPerShare(stock, assumptions);
  const ddmFairValue = calculateDdmPerShare(
    stock.dps,
    assumptions.discountRatePct,
    Math.min(assumptions.terminalGrowthPct + 1, assumptions.discountRatePct - 2)
  );

  const methods: { label: string; value: number }[] = [];
  if (grahamNumber) methods.push({ label: "Graham Number", value: grahamNumber });
  if (historicalPerFairValue)
    methods.push({
      label: "5Y Historical PER Mean",
      value: historicalPerFairValue,
    });
  if (historicalPbvFairValue)
    methods.push({
      label: "5Y Historical PBV Mean",
      value: historicalPbvFairValue,
    });
  if (dcfFairValue) methods.push({ label: "DCF (Cash Flow)", value: dcfFairValue });
  if (ddmFairValue) methods.push({ label: "DDM (Dividend)", value: ddmFairValue });

  const compositeFairValue = median(methods.map((m) => m.value));
  const marginOfSafetyPct =
    compositeFairValue !== null && stock.price > 0
      ? ((compositeFairValue - stock.price) / compositeFairValue) * 100
      : null;

  const maxBuyPrice20 = compositeFairValue ? compositeFairValue * 0.8 : null;
  const maxBuyPrice30 = compositeFairValue ? compositeFairValue * 0.7 : null;

  let verdict: ValuationVerdict = "SPECULATIVE";
  let verdictLabel = "Speculative / Insufficient Data";
  let verdictDescription =
    "Earnings or historical data are insufficient to compute a reliable intrinsic value (e.g., negative EPS or limited history).";

  if (marginOfSafetyPct !== null && (stock.eps === null || stock.eps > 0)) {
    if (marginOfSafetyPct >= 20) {
      verdict = "UNDERVALUED";
      verdictLabel = "Undervalued (Buy Zone)";
      verdictDescription = `Current share price trades at roughly a ${marginOfSafetyPct.toFixed(1)}% discount below the composite intrinsic value estimate.`;
    } else if (marginOfSafetyPct >= -10) {
      verdict = "FAIR";
      verdictLabel = "Fair Value";
      verdictDescription =
        "Current price is close to its estimated fair value. Consider waiting for a deeper pullback if you require a 20%+ Margin of Safety.";
    } else {
      verdict = "OVERVALUED";
      verdictLabel = "Overvalued";
      verdictDescription = `Current share price trades roughly ${Math.abs(marginOfSafetyPct).toFixed(1)}% above its composite intrinsic value estimate, leaving no margin of safety.`;
    }
  }

  return {
    currentPrice: stock.price,
    grahamNumber,
    historicalPerFairValue,
    historicalPbvFairValue,
    dcfFairValue,
    ddmFairValue,
    compositeFairValue,
    marginOfSafetyPct,
    maxBuyPrice20,
    maxBuyPrice30,
    verdict,
    verdictLabel,
    verdictDescription,
    methodsUsed: methods.map((m) => m.label),
  };
}
