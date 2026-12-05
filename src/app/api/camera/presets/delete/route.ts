import { NextResponse } from "next/server";
import { deletePreset } from "@/lib/camera/client";
import { demoDeletePreset } from "@/lib/camera/demo";
import { isDemoMode } from "@/config/env";
import { presetDeleteSchema } from "@/lib/validation";
import { handleCameraError, readJson } from "@/lib/security/api";
import { isSameOrigin, jsonError, rateLimit, requireAuth } from "@/lib/security/guard";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<NextResponse> {
  const unauth = await requireAuth();
  if (unauth) return unauth;
  if (!isSameOrigin(req)) return jsonError("Cross-origin request rejected.", 403);
  if (!rateLimit("preset:delete", 30, 10)) return jsonError("Too many commands. Slow down.", 429);

  const body = await readJson(req);
  if (body === null) return jsonError("Invalid JSON body.", 400);

  const parsed = presetDeleteSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid preset id.", 400);

  if (isDemoMode()) {
    demoDeletePreset(parsed.data.id);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    await deletePreset(parsed.data.id);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleCameraError(err, "preset:delete:cam");
  }
}
