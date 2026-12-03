import { NextResponse } from "next/server";
import { getRanges } from "@/lib/camera/client";
import { getConfig } from "@/config/env";
import { handleCameraError } from "@/lib/security/api";
import { requireAuth } from "@/lib/security/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const unauth = await requireAuth();
  if (unauth) return unauth;

  try {
    const [ranges, cfg] = await Promise.all([getRanges(), Promise.resolve(getConfig().camera)]);
    return NextResponse.json(
      {
        channel: cfg.channel,
        ranges,
        focusEnabled: cfg.enableFocus,
        maxContinuousMoveMs: cfg.maxContinuousMoveMs
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleCameraError(err, "capabilities");
  }
}
