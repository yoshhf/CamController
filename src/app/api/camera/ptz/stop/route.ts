import { NextResponse } from "next/server";
import { stopMotion } from "@/lib/camera/client";
import { demoStop } from "@/lib/camera/demo";
import { isDemoMode } from "@/config/env";
import { handleCameraError } from "@/lib/security/api";
import { isSameOrigin, jsonError, rateLimit, requireAuth } from "@/lib/security/guard";

export const runtime = "nodejs";

/**
 * Explicit Stop. Always reachable, never rate-limited into failure:
 * this is the safety path, so it gets its own generous budget.
 */
export async function POST(req: Request): Promise<NextResponse> {
  const unauth = await requireAuth();
  if (unauth) return unauth;
  if (!isSameOrigin(req)) return jsonError("Cross-origin request rejected.", 403);
  if (!rateLimit("ptz:stop", 600, 120)) return jsonError("Too many commands. Slow down.", 429);

  if (isDemoMode()) {
    demoStop();
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    await stopMotion();
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleCameraError(err, "ptz:stop:cam");
  }
}
