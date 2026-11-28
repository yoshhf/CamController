import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/security/guard";
import { getConfig } from "@/config/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lets the UI decide between the login screen and the controller. */
export async function GET(): Promise<NextResponse> {
  const authenticated = await isAuthenticated();
  const { camera, stream } = getConfig();
  // The go2rtc player URL is only handed out after login; the browser then
  // talks to go2rtc directly so WebRTC/MSE keeps its low latency.
  const streamInfo =
    stream && authenticated
      ? {
          src: stream.src,
          mode: stream.mode,
          url: `${stream.baseUrl}/stream.html?src=${encodeURIComponent(stream.src)}&mode=${stream.mode}&background=false`
        }
      : null;
  return NextResponse.json(
    {
      authenticated,
      camera: { baseUrl: camera.baseUrl, channel: camera.channel },
      focusEnabled: camera.enableFocus,
      maxContinuousMoveMs: camera.maxContinuousMoveMs,
      stream: streamInfo
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
