import { NextResponse } from "next/server";
import { CameraError } from "@/lib/camera/client";
import { jsonError, rateLimit } from "@/lib/security/guard";

/** Maps a thrown error to a sanitized, credential-free response. */
export function handleCameraError(err: unknown, key: string): NextResponse {
  if (!rateLimit(key, 300, 60)) {
    return jsonError("Too many camera requests. Slow down.", 429);
  }
  if (err instanceof CameraError) {
    const status =
      err.kind === "auth" ? 502 : err.kind === "timeout" ? 504 : err.kind === "unsupported" ? 400 : 502;
    return jsonError(err.message, status);
  }
  return jsonError("Unexpected error talking to the camera.", 500);
}

/** Reads and JSON-parses a request body, returning null on failure. */
export async function readJson(req: Request): Promise<unknown | null> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
