import { NextResponse } from "next/server";
import { getDeviceInfo, getPosition, getPresets } from "@/lib/camera/client";
import { demoDeviceInfo, demoPosition, demoPresets } from "@/lib/camera/demo";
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
      {
        connected: true,
        position: demoPosition(),
        device: demoDeviceInfo(),
        presetCount: demoPresets().length,
        checkedAt: new Date().toISOString()
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const [position, device, presets] = await Promise.all([
      getPosition(),
      getDeviceInfo().catch(() => null),
      getPresets().catch(() => [])
    ]);
    return NextResponse.json(
      {
        connected: true,
        position,
        device,
        presetCount: presets.length,
        checkedAt: new Date().toISOString()
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleCameraError(err, "status");
  }
}
