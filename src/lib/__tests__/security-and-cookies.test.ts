import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_FILTER_STATE, parseFilterCookie } from "../filter-cookies";
import { checkRateLimit, isSameOriginRequest } from "../security";

test("parseFilterCookie parses valid filter JSON and sanitizes tampered fields", () => {
  const validRaw = encodeURIComponent(
    JSON.stringify({
      preset: "quality-value",
      search: "BBCA",
      sector: "Finance",
      verdictFilter: "UNDERVALUED",
      maxPer: "15",
      maxPbv: "2.5",
      minRoe: "12",
      minScore: "65",
      sortBy: "marginOfSafety",
      sortDir: "asc",
    })
  );
  const parsed = parseFilterCookie(validRaw);
  assert.equal(parsed.preset, "quality-value");
  assert.equal(parsed.search, "BBCA");
  assert.equal(parsed.verdictFilter, "UNDERVALUED");
  assert.equal(parsed.maxPer, "15");
  assert.equal(parsed.sortBy, "marginOfSafety");
  assert.equal(parsed.sortDir, "asc");

  // Tampered / invalid values fall back safely
  const tampered = encodeURIComponent(
    JSON.stringify({
      preset: "<script>alert(1)</script>",
      verdictFilter: "HACKED",
      maxPer: "15; DROP TABLE",
      sortBy: "evilField",
      sortDir: "sideways",
    })
  );
  const safe = parseFilterCookie(tampered);
  assert.equal(safe.preset, "all");
  assert.equal(safe.verdictFilter, "ALL");
  assert.equal(safe.maxPer, "");
  assert.equal(safe.sortBy, "marketCap");
  assert.equal(safe.sortDir, "desc");

  assert.deepEqual(parseFilterCookie("not-valid-json"), DEFAULT_FILTER_STATE);
});

test("checkRateLimit blocks after maxRequests within window", () => {
  const key = `test-ip-${Date.now()}`;
  const r1 = checkRateLimit(key, 2, 10_000);
  const r2 = checkRateLimit(key, 2, 10_000);
  const r3 = checkRateLimit(key, 2, 10_000);

  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.ok(r3.retryAfterSec >= 1);
});

test("isSameOriginRequest validates Origin vs Host", () => {
  const same = new Headers({
    origin: "https://idx-insight.vercel.app",
    host: "idx-insight.vercel.app",
  });
  assert.equal(isSameOriginRequest(same), true);

  const cross = new Headers({
    origin: "https://evil-attacker.com",
    host: "idx-insight.vercel.app",
  });
  assert.equal(isSameOriginRequest(cross), false);
});
