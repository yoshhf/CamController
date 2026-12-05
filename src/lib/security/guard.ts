import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getConfig, isDemoMode } from "@/config/env";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

/* ---------------------------------------------------------------- */
/* In-memory rate limiting (single-process LAN app)                  */
/* ---------------------------------------------------------------- */

interface Bucket {
  tokens: number;
  updated: number;
}

const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, capacity: number, refillPerSec: number): boolean {
  const now = Date.now();
  const b = buckets.get(key) ?? { tokens: capacity, updated: now };
  const elapsed = (now - b.updated) / 1000;
  b.tokens = Math.min(capacity, b.tokens + elapsed * refillPerSec);
  b.updated = now;
  if (b.tokens < 1) {
    buckets.set(key, b);
    return false;
  }
  b.tokens -= 1;
  buckets.set(key, b);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (now - v.updated > 300_000) buckets.delete(k);
  }
  return true;
}

/* ---------------------------------------------------------------- */
/* Origin / CSRF check for state-changing requests                    */
/* ---------------------------------------------------------------- */

export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  // Non-browser or same-origin form posts send no Origin; fall back to Sec-Fetch-Site.
  if (!origin) {
    const site = req.headers.get("sec-fetch-site");
    return site === null || site === "same-origin" || site === "none";
  }
  try {
    const o = new URL(origin);
    const host = req.headers.get("host");
    return host !== null && o.host === host;
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------------- */
/* Session guard                                                      */
/* ---------------------------------------------------------------- */

export async function isAuthenticated(): Promise<boolean> {
  // Demo mode never requires a login so the UI can be previewed instantly.
  if (isDemoMode()) return true;
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token, getConfig().authSecret);
}

/** Returns a 401 response when unauthenticated, otherwise null. */
export async function requireAuth(): Promise<NextResponse | null> {
  if (await isAuthenticated()) return null;
  return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
}

export function jsonOk<T>(data: T): NextResponse {
  return NextResponse.json(data, {
    status: 200,
    headers: { "Cache-Control": "no-store" }
  });
}

export function jsonError(message: string, status: number): NextResponse {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
