"use client";

import { BarChart3, BookmarkCheck, GitCompare, Search, TrendingUp } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { searchStocksAction, type QuickStockSuggestion } from "@/app/actions";
import { VerdictBadge } from "@/components/VerdictBadge";
import { formatIDR } from "@/lib/format";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<QuickStockSuggestion[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(() => {
      searchStocksAction(query)
        .then((res) => {
          if (active) setSuggestions(res);
        })
        .catch(() => {});
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = query.trim().replace(/\.JK$/i, "").toUpperCase();
    if (!clean) return;
    const exactOrFirst =
      suggestions.find((c) => c.ticker === clean)?.ticker ??
      suggestions[0]?.ticker ??
      clean;
    setOpen(false);
    setQuery("");
    router.push(`/stock/${exactOrFirst}`);
  }

  const navLinks = [
    { href: "/", label: "IDX Screener", icon: BarChart3 },
    { href: "/compare", label: "Compare", icon: GitCompare },
    { href: "/watchlist", label: "Watchlist", icon: BookmarkCheck },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-slate-900">
                IDX Insight
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                IDX Fundamental Analysis
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navLinks.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/stock")
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div ref={containerRef} className="relative w-full sm:w-80">
          <form onSubmit={handleSubmit} className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              placeholder="Search ticker or company (e.g. BBCA)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </form>

          {open && (suggestions.length > 0 || query.trim().length >= 2) && (
            <div className="absolute right-0 left-0 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
              {suggestions.map((item) => (
                <button
                  key={item.ticker}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                    router.push(`/stock/${item.ticker}`);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {item.ticker}
                      </span>
                      <VerdictBadge verdict={item.verdict} compact />
                    </div>
                    <p className="truncate text-xs text-slate-500">{item.name}</p>
                  </div>
                  <span className="text-xs font-semibold text-slate-700 tabular-nums">
                    {formatIDR(item.price)}
                  </span>
                </button>
              ))}
              {query.trim().length >= 2 &&
                !suggestions.some(
                  (s) => s.ticker === query.trim().toUpperCase()
                ) && (
                  <button
                    type="button"
                    onClick={() => {
                      const clean = query.trim().replace(/\.JK$/i, "").toUpperCase();
                      setOpen(false);
                      setQuery("");
                      router.push(`/stock/${clean}`);
                    }}
                    className="mt-1 flex w-full items-center justify-between rounded-lg border border-dashed border-emerald-300 bg-emerald-50/60 px-2.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                  >
                    <span>
                      Run live analysis for{" "}
                      <strong className="font-mono">
                        {query.trim().toUpperCase()}
                      </strong>
                    </span>
                    <span>Open →</span>
                  </button>
                )}
            </div>
          )}
        </div>

        <nav className="flex w-full items-center gap-1 border-t border-slate-100 pt-2 md:hidden">
          {navLinks.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/stock")
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium ${
                  active
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
