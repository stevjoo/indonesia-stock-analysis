# IDX Insight — Indonesian Stock Fundamental & Valuation Analysis

A full-market fundamental analysis and intrinsic valuation web application for **Indonesia Stock Exchange (IDX / BEI)** equities — designed to help value investors screen quality businesses and avoid overpaying.

Built with **Next.js 16 (App Router)**, **TypeScript**, and **Tailwind CSS**, requiring **zero external database** and ready for one-click deployment on **Vercel**.


## Key Features

### 1. Full IDX Stock Screener (`/`)
- Covers **880+ IDX-listed equities** with live pricing, valuation multiples, profitability, leverage, dividend yield, and growth metrics.
- **One-click strategy presets:** *Quality & Cheap (MoS ≥ 15%)*, *Healthy Blue Chips*, *High Dividend (≥ 4.5%)*, and *Deep Value (PBV < 1x)*.
- **Cookie-persisted filters:** Screener presets, sector, valuation status, ratio thresholds, and sort preferences are automatically saved in browser cookies (`idx_screener_filters`) and restored server-side on reload—no database required.

### 2. Deep Stock Analysis & Fair Value Simulator (`/stock/[ticker]`)
- **Multi-Model Intrinsic Value Calculator:** Combines **Graham Number**, **5Y Historical PER Mean**, **5Y Historical PBV Mean**, **2-Stage DCF**, and **Gordon Growth DDM** into a composite fair value estimate, **Margin of Safety (%)**, and **Safe Buy Price** zones (20% and 30% MoS).
- **Interactive Assumptions:** Real-time sliders for 5Y growth rate, discount rate (WACC), terminal growth, and target Margin of Safety.
- **Interactive Charts:** 1Y & 5Y price history with Fair Value and Safe Buy reference lines, **5Y PER & PBV Valuation Bands** (Mean and ±1 SD), and multi-year Revenue / Net Income / Free Cash Flow bar charts.
- **Strict 4-Pillar Fundamental Scorecard (0–100, Grade A–E):** Zero-baseline scoring across *Profitability*, *Financial Health & Solvency*, *Growth & Consistency*, and *Valuation & Yield* with anti-value-trap guards and sector-aware rules for banking/financial stocks.
- **Historical Financial Statements:** Annual and quarterly Income Statement, Balance Sheet, and Cash Flow tables.

### 3. Peer Comparison (`/compare`)
- Compare up to 4 IDX stocks side by side with sector presets (*Big 4 Banks*, *Telecom*, *Consumer*, *Energy & Mining*) and automatic best-in-group highlighting.

### 4. Watchlist & Target Buy Prices (`/watchlist`)
- Track shortlisted stocks, custom maximum buy prices, and investment thesis notes directly in browser storage (`localStorage`), with **Export / Import JSON** backup for moving across devices.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack, Cache Components, Proxy)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4 + Lucide Icons
- **Charts:** Recharts
- **Market & Financial Data:** Server-side live IDX market feed + `yahoo-finance2` (`.JK` fundamentals & history) + bundled fallback snapshot (`src/data/idx-fallback.json`)


## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

Open `http://localhost:3000`.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start local development server |
| `npm run build` | Create production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript type check |
| `npm test` | Run unit tests |

---

## Disclaimer

This is a **vibe-coded project** built and intended strictly for **personal use** and personal fundamental research on Indonesian equities (IDX). It is not intended for commercial distribution, and it does not constitute financial or investment advice. Always verify financial figures against official IDX disclosures before making investment decisions.
