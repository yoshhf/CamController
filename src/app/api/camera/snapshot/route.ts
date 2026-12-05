import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/camera/client";
import { demoSnapshotSvg } from "@/lib/camera/demo";
import { isDemoMode } from "@/config/env";
import { requireAuth } from "@/lib/security/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = new Set([101, 102, 103]);

/** `ptz-20261203-142205.jpg` in the server's local time. */
function fileName(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `ptz-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(
    d.getMinutes()
  )}${p(d.getSeconds())}.jpg`;
}

/**
 * Snapshot proxy.
 *  - default: inline JPEG (used by the preview fallback)
 *  - `?download=1`: attachment with a timestamped name (full-resolution photo)
 *  - `?ch=101|102|103`: stream channel (101 = 1920×1080)
 */
export async function GET(req: Request): Promise<Response> {
  const unauth = await requireAuth();
  if (unauth) return unauth;

  const url = new URL(req.url);
  const ch = Number(url.searchParams.get("ch") ?? 101);
  if (!ALLOWED.has(ch)) {
    return NextResponse.json({ error: "Unsupported snapshot channel." }, { status: 400 });
  }
  const download = url.searchParams.get("download") === "1";

  if (isDemoMode()) {
    return new Response(demoSnapshotSvg(), {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "no-store, max-age=0"
      }
    });
  }

  try {
    const { data, contentType } = await getSnapshot(ch);
    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Cache-Control": "no-store, max-age=0"
    };
    if (download) {
      headers["Content-Disposition"] = `attachment; filename="${fileName()}"`;
    }
    return new Response(data as unknown as BodyInit, { status: 200, headers });
  } catch {
    return new NextResponse(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
