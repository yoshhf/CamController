import { NextResponse } from "next/server";
import { savePreset } from "@/lib/camera/client";
import { demoSavePreset } from "@/lib/camera/demo";
import { isDemoMode } from "@/config/env";
import { presetSaveSchema } from "@/lib/validation";
import { handleCameraError, readJson } from "@/lib/security/api";
import { isSameOrigin, jsonError, rateLimit, requireAuth } from "@/lib/security/guard";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<NextResponse> {
  const unauth = await requireAuth();
  if (unauth) return unauth;
  if (!isSameOrigin(req)) return jsonError("Cross-origin request rejected.", 403);
  if (!rateLimit("preset:save", 30, 10)) return jsonError("Too many commands. Slow down.", 429);

  const body = await readJson(req);
  if (body === null) return jsonError("Invalid JSON body.", 400);

  const parsed = presetSaveSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid preset name or id.", 400);

  if (isDemoMode()) {
    demoSavePreset(parsed.data.id, parsed.data.name);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    await savePreset(parsed.data.id, parsed.data.name);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleCameraError(err, "preset:save:cam");
  }
}
