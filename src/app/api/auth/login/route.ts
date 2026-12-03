import { NextResponse } from "next/server";
import { getConfig } from "@/config/env";
import { createSessionToken, safeEqual, SESSION_COOKIE } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { isSameOrigin, jsonError, rateLimit } from "@/lib/security/guard";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<NextResponse> {
  if (!isSameOrigin(req)) return jsonError("Cross-origin request rejected.", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`login:${ip}`, 5, 5 / 60)) {
    return jsonError("Too many attempts. Wait a minute and try again.", 429);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return jsonError("Password is required.", 400);

  const { password, authSecret } = getConfig();
  if (!safeEqual(parsed.data.password, password)) {
    return jsonError("Incorrect password.", 401);
  }

  const token = await createSessionToken(authSecret);
  const res = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: req.headers.get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: 60 * 60 * 12
  });
  return res;
}
