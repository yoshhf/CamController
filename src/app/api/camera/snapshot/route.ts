import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/camera/client";
import { requireAuth } from "@/lib/security/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const unauth = await requireAuth();
  if (unauth) return unauth;

  try {
    const { data, contentType } = await getSnapshot();
    return new Response(data as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store, max-age=0"
      }
    });
  } catch {
    return new NextResponse(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
