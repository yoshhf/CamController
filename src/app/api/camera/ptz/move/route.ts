import { NextResponse } from "next/server";
import { moveContinuous } from "@/lib/camera/client";
import { demoMoveContinuous } from "@/lib/camera/demo";
import { isDemoMode } from "@/config/env";
import { continuousSchema } from "@/lib/validation";
import { readJson, handleCameraError } from "@/lib/security/api";
import { isSameOrigin, jsonError, rateLimit, requireAuth } from "@/lib/security/guard";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<NextResponse> {
  const unauth = await requireAuth();
  if (unauth) return unauth;
  if (!isSameOrigin(req)) return jsonError("Cross-origin request rejected.", 403);
  if (!rateLimit("ptz:move", 120, 30)) return jsonError("Too many commands. Slow down.", 429);

  const body = await readJson(req);
  if (body === null) return jsonError("Invalid JSON body.", 400);

  const parsed = continuousSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid movement command.", 400);

  if (isDemoMode()) {
    demoMoveContinuous(parsed.data);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    await moveContinuous(parsed.data);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleCameraError(err, "ptz:move:cam");
  }
}
