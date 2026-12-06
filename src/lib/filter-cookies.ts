import type { ValuationVerdict } from "@/types/stock";

export type PresetKey =
  | "all"
  | "quality-value"
  | "dividend"
  | "bluechip"
  | "deep-value";

export type SortField =
  | "marketCap"
  | "price"
  | "per"
  | "pbv"
  | "roe"
  | "dividendYield"
  | "marginOfSafety"
  | "fundamentalScore";

export interface ScreenerFilterState {
  preset: PresetKey;
  search: string;
  sector: string;
  verdictFilter: ValuationVerdict | "ALL";
  maxPer: string;
  maxPbv: string;
  minRoe: string;
  minScore: string;
  sortBy: SortField;
  sortDir: "asc" | "desc";
}

export const FILTER_COOKIE_NAME = "idx_screener_filters";

export const DEFAULT_FILTER_STATE: ScreenerFilterState = {
  preset: "all",
  search: "",
  sector: "ALL",
  verdictFilter: "ALL",
  maxPer: "",
  maxPbv: "",
  minRoe: "",
  minScore: "",
  sortBy: "marketCap",
  sortDir: "desc",
};

const VALID_PRESETS = new Set<PresetKey>([
  "all",
  "quality-value",
  "dividend",
  "bluechip",
  "deep-value",
]);

const VALID_VERDICTS = new Set<ValuationVerdict | "ALL">([
  "ALL",
  "UNDERVALUED",
  "FAIR",
  "OVERVALUED",
  "SPECULATIVE",
]);

const VALID_SORT_FIELDS = new Set<SortField>([
  "marketCap",
  "price",
  "per",
  "pbv",
  "roe",
  "dividendYield",
  "marginOfSafety",
  "fundamentalScore",
]);

function safeNumericString(val: unknown): string {
  if (typeof val !== "string") return "";
  const trimmed = val.trim();
  if (trimmed === "") return "";
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return trimmed.slice(0, 10);
  return "";
}

export function parseFilterCookie(raw: string | undefined | null): ScreenerFilterState {
  if (!raw) return DEFAULT_FILTER_STATE;
  try {
    const decoded = decodeURIComponent(raw);
    if (decoded.length > 2048) return DEFAULT_FILTER_STATE;
    const obj = JSON.parse(decoded) as Record<string, unknown>;
    if (!obj || typeof obj !== "object") return DEFAULT_FILTER_STATE;

    const preset = VALID_PRESETS.has(obj.preset as PresetKey)
      ? (obj.preset as PresetKey)
      : "all";
    const verdictFilter = VALID_VERDICTS.has(obj.verdictFilter as ValuationVerdict | "ALL")
      ? (obj.verdictFilter as ValuationVerdict | "ALL")
      : "ALL";
    const sortBy = VALID_SORT_FIELDS.has(obj.sortBy as SortField)
      ? (obj.sortBy as SortField)
      : "marketCap";
    const sortDir = obj.sortDir === "asc" ? "asc" : "desc";
    const search =
      typeof obj.search === "string" ? obj.search.slice(0, 40) : "";
    const sector =
      typeof obj.sector === "string" ? obj.sector.slice(0, 60) : "ALL";

    return {
      preset,
      search,
      sector: sector || "ALL",
      verdictFilter,
      maxPer: safeNumericString(obj.maxPer),
      maxPbv: safeNumericString(obj.maxPbv),
      minRoe: safeNumericString(obj.minRoe),
      minScore: safeNumericString(obj.minScore),
      sortBy,
      sortDir,
    };
  } catch {
    return DEFAULT_FILTER_STATE;
  }
}

export function writeFilterCookieClient(state: ScreenerFilterState): void {
  if (typeof document === "undefined") return;
  const serialized = encodeURIComponent(JSON.stringify(state));
  const secureFlag =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  document.cookie = `${FILTER_COOKIE_NAME}=${serialized}; Path=/; Max-Age=2592000; SameSite=Lax${secureFlag}`;
}

export function clearFilterCookieClient(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${FILTER_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
}
