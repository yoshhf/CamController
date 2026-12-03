import { NextResponse } from "next/server";
import { getPresets } from "@/lib/camera/client";
import { handleCameraError } from "@/lib/security/api";
import { requireAuth } from "@/lib/security/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const unauth = await requireAuth();
  if (unauth) return unauth;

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
