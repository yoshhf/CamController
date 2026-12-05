import { NextResponse } from "next/server";
import { moveAbsolute } from "@/lib/camera/client";
import { demoMoveAbsolute } from "@/lib/camera/demo";
import { isDemoMode } from "@/config/env";
import { absoluteSchema } from "@/lib/validation";
import { handleCameraError, readJson } from "@/lib/security/api";
import { isSameOrigin, jsonError, rateLimit, requireAuth } from "@/lib/security/guard";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<NextResponse> {
  const unauth = await requireAuth();
  if (unauth) return unauth;
  if (!isSameOrigin(req)) return jsonError("Cross-origin request rejected.", 403);
  if (!rateLimit("ptz:absolute", 60, 20)) return jsonError("Too many commands. Slow down.", 429);

  const body = await readJson(req);
  if (body === null) return jsonError("Invalid JSON body.", 400);

  const parsed = absoluteSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid absolute position.", 400);

  if (isDemoMode()) {
    demoMoveAbsolute(parsed.data);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    await moveAbsolute(parsed.data);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleCameraError(err, "ptz:absolute:cam");
  }
}
