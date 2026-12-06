import { NextResponse, type NextRequest } from "next/server";
import { checkRateLimit, getClientIp, isSameOriginRequest } from "@/lib/security";

const SECURITY_HEADERS: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  "X-DNS-Prefetch-Control": "off",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; "),
};

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Hide/block any probed /api/* endpoints
  if (pathname.startsWith("/api/")) {
    return new NextResponse(null, { status: 404, headers: SECURITY_HEADERS });
  }

  // Enforce same-origin on POST (Server Actions)
  if (request.method === "POST" && !isSameOriginRequest(request.headers)) {
    return new NextResponse("Forbidden", { status: 403, headers: SECURITY_HEADERS });
  }

  // Rate limit per IP
  const ip = getClientIp(request.headers);
  const isPost = request.method === "POST";
  const limit = checkRateLimit(
    `${isPost ? "post" : "get"}:${ip}`,
    isPost ? 20 : 120,
    60_000
  );

  if (!limit.allowed) {
    return new NextResponse("Too many requests. Please try again shortly.", {
      status: 429,
      headers: {
        ...SECURITY_HEADERS,
        "Retry-After": String(limit.retryAfterSec),
      },
    });
  }

  const response = NextResponse.next();
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
