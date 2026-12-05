import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/security/guard";
import { getConfig, isDemoMode } from "@/config/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lets the UI decide between the login screen and the controller. */
export async function GET(): Promise<NextResponse> {
  const authenticated = await isAuthenticated();
  const { camera } = getConfig();
  return NextResponse.json(
    {
      authenticated,
      demo: isDemoMode(),
      camera: { baseUrl: camera.baseUrl, channel: camera.channel },
      focusEnabled: camera.enableFocus,
      maxContinuousMoveMs: camera.maxContinuousMoveMs
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
