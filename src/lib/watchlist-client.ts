"use client";

import { useSyncExternalStore } from "react";
import type { WatchlistItem } from "@/types/stock";

const STORAGE_KEY = "idx-insight-watchlist-v1";
const CHANGE_EVENT = "idx-watchlist-change";
const EMPTY_WATCHLIST: WatchlistItem[] = [];

let cachedRaw: string | null = null;
let cachedParsed: WatchlistItem[] = EMPTY_WATCHLIST;

export function loadLocalWatchlist(): WatchlistItem[] {
  if (typeof window === "undefined") return EMPTY_WATCHLIST;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = EMPTY_WATCHLIST;
      return cachedParsed;
    }
    const parsed = JSON.parse(raw);
    cachedParsed = Array.isArray(parsed) ? parsed : EMPTY_WATCHLIST;
    return cachedParsed;
  } catch {
    return EMPTY_WATCHLIST;
  }
}

export function saveLocalWatchlist(items: WatchlistItem[]): void {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(items);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedParsed = items;
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

function subscribeWatchlist(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function useLocalWatchlist(): { items: WatchlistItem[]; ready: boolean } {
  const items = useSyncExternalStore(
    subscribeWatchlist,
    loadLocalWatchlist,
    () => EMPTY_WATCHLIST
  );
  const ready = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  return { items, ready };
}

export function upsertWatchlistItem(item: {
  ticker: string;
  name: string;
  targetBuyPrice: number | null;
  thesisNote: string;
}): WatchlistItem[] {
  const now = new Date().toISOString();
  const current = loadLocalWatchlist();
  const ticker = item.ticker.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 8);
  if (!ticker) return current;
  const existing = current.find((w) => w.ticker === ticker);

  const nextItem: WatchlistItem = {
    ticker,
    name: item.name.slice(0, 120),
    targetBuyPrice:
      typeof item.targetBuyPrice === "number" &&
      Number.isFinite(item.targetBuyPrice) &&
      item.targetBuyPrice >= 0
        ? item.targetBuyPrice
        : null,
    thesisNote: item.thesisNote.slice(0, 1000),
    addedAt: existing?.addedAt ?? now,
    updatedAt: now,
  };

  const nextList = [nextItem, ...current.filter((w) => w.ticker !== ticker)];
  saveLocalWatchlist(nextList);
  return nextList;
}

export function removeWatchlistItem(ticker: string): WatchlistItem[] {
  const clean = ticker.toUpperCase();
  const nextList = loadLocalWatchlist().filter((w) => w.ticker !== clean);
  saveLocalWatchlist(nextList);
  return nextList;
}
