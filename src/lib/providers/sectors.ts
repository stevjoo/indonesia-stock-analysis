export interface SectorsEnrichment {
  subSector?: string;
  listingBoard?: string;
  marketCapRank?: number;
  summary?: string;
}

/**
 * Optional Sectors.app API adapter.
 * Activated automatically if SECTORS_API_KEY is configured in Vercel / .env.local.
 */
export async function fetchSectorsEnrichment(
  ticker: string
): Promise<SectorsEnrichment | null> {
  const apiKey = process.env.SECTORS_API_KEY?.trim();
  if (!apiKey) return null;

  const clean = ticker.replace(/\.JK$/i, "").toUpperCase();
  try {
    const res = await fetch(
      `https://api.sectors.app/v1/company/report/${clean}/?sections=overview`,
      {
        headers: {
          Authorization: apiKey,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      overview?: {
        sub_sector?: string;
        listing_board?: string;
        market_cap_rank?: number;
      };
      company_name?: string;
    };
    return {
      subSector: json.overview?.sub_sector,
      listingBoard: json.overview?.listing_board,
      marketCapRank: json.overview?.market_cap_rank,
    };
  } catch {
    return null;
  }
}
