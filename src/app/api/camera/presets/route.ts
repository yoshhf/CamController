import { NextResponse } from "next/server";
import { getPresets } from "@/lib/camera/client";
import { demoPresets } from "@/lib/camera/demo";
import { isDemoMode } from "@/config/env";
import { handleCameraError } from "@/lib/security/api";
import { requireAuth } from "@/lib/security/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const unauth = await requireAuth();
  if (unauth) return unauth;

  if (isDemoMode()) {
    return NextResponse.json(
      { presets: demoPresets() },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const presets = await getPresets();
    return NextResponse.json(
      { presets },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleCameraError(err, "presets");
  }
}
