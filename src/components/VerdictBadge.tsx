import type { FundamentalScorecard, ValuationVerdict } from "@/types/stock";

const VERDICT_CONFIG: Record<
  ValuationVerdict,
  { label: string; shortLabel: string; className: string }
> = {
  UNDERVALUED: {
    label: "Undervalued (Buy Zone)",
    shortLabel: "Undervalued",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  FAIR: {
    label: "Fair Value",
    shortLabel: "Fair",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  OVERVALUED: {
    label: "Overvalued",
    shortLabel: "Overvalued",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  SPECULATIVE: {
    label: "Speculative / Loss",
    shortLabel: "Speculative",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

const GRADE_CONFIG: Record<FundamentalScorecard["grade"], string> = {
  A: "bg-emerald-600 text-white",
  B: "bg-teal-600 text-white",
  C: "bg-amber-500 text-white",
  D: "bg-orange-500 text-white",
  E: "bg-rose-600 text-white",
};

export function VerdictBadge({
  verdict,
  compact = false,
}: {
  verdict: ValuationVerdict;
  compact?: boolean;
}) {
  const cfg = VERDICT_CONFIG[verdict] ?? VERDICT_CONFIG.SPECULATIVE;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${cfg.className}`}
    >
      {compact ? cfg.shortLabel : cfg.label}
    </span>
  );
}

export function GradeBadge({
  grade,
  score,
}: {
  grade: FundamentalScorecard["grade"];
  score?: number;
}) {
  const cls = GRADE_CONFIG[grade] ?? GRADE_CONFIG.C;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold ${cls}`}
      >
        {grade}
      </span>
      {score !== undefined && (
        <span className="text-xs font-semibold text-slate-600 tabular-nums">
          {score}/100
        </span>
      )}
    </span>
  );
}
