import { NextResponse } from "next/server";
import { openMjpegStream } from "@/lib/camera/client";
import { demoSnapshotSvg } from "@/lib/camera/demo";
import { isDemoMode } from "@/config/env";
import { handleCameraError } from "@/lib/security/api";
import { jsonError, rateLimit, requireAuth } from "@/lib/security/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Streams we allow the browser to view. */
const ALLOWED = new Set([101, 102, 103]);

/** Hard cap so a forgotten tab cannot hold a camera connection forever. */
const MAX_STREAM_MS = 10 * 60 * 1000;

/**
 * The camera serves one preview stream at a time, and browsers do not abort an
 * `<img>` MJPEG request when the element is removed. New previews therefore
 * replace the previous one here: abort it, give the camera a moment to free
 * the slot, then open the new stream.
 */
let active: AbortController | null = null;
let startChain: Promise<void> = Promise.resolve();
const RELEASE_MS = 900;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** The camera occasionally needs a second try while it frees the slot. */
async function openWithRetry(ch: number, signal: AbortSignal): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await openMjpegStream(ch, signal);
    } catch (err) {
      lastError = err;
      if (signal.aborted) throw err;
      if (attempt === 0) await sleep(800);
    }
  }
  throw lastError;
}

export async function GET(req: Request): Promise<Response> {
  const unauth = await requireAuth();
  if (unauth) return unauth;
  if (!rateLimit("stream", 30, 10)) return jsonError("Too many stream requests.", 429);

  const ch = Number(new URL(req.url).searchParams.get("ch") ?? 102);
  if (!ALLOWED.has(ch)) return jsonError("Unsupported stream channel.", 400);

  if (isDemoMode()) {
    // No real MJPEG in demo: serve one synthetic frame; the UI polls snapshots.
    return new Response(demoSnapshotSvg(), {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "no-store, no-transform"
      }
    });
  }

  const controller = new AbortController();

  // Serialize startup so two quick requests cannot both open a stream.
  let release!: () => void;
  const previous = startChain;
  startChain = new Promise<void>((r) => (release = r));
  await previous;
  try {
    if (active) {
      active.abort();
      active = null;
      await sleep(RELEASE_MS);
    }
    if (req.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    active = controller;
  } finally {
    release();
  }

  const onAbort = () => controller.abort();
  req.signal.addEventListener("abort", onAbort);
  const cap = setTimeout(() => controller.abort(), MAX_STREAM_MS);

  let upstream: Response;
  try {
    upstream = await openWithRetry(ch, controller.signal);
  } catch (err) {
    clearTimeout(cap);
    req.signal.removeEventListener("abort", onAbort);
    if (active === controller) active = null;
    return handleCameraError(err, "stream:cam");
  }

  const source = upstream.body;
  if (!source) {
    clearTimeout(cap);
    req.signal.removeEventListener("abort", onAbort);
    if (active === controller) active = null;
    return jsonError("Camera returned no stream body.", 502);
  }

  const reader = source.getReader();
  const cleanup = () => {
    clearTimeout(cap);
    req.signal.removeEventListener("abort", onAbort);
    if (active === controller) active = null;
  };

  // Pass multipart frames through untouched; no transcoding, no buffering.
  const body = new ReadableStream<Uint8Array>({
    async pull(c) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          cleanup();
          c.close();
          return;
        }
        c.enqueue(value);
      } catch {
        cleanup();
        if (controller.signal.aborted) {
          // Superseded by a newer preview, client gone, or 10-minute cap.
          try {
            c.close();
          } catch {
            /* already closed */
          }
        } else {
          c.error(new Error("stream closed"));
        }
      }
    },
    cancel(reason) {
      cleanup();
      controller.abort();
      void reader.cancel(reason).catch(() => {});
    }
  });

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "multipart/x-mixed-replace",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no"
    }
  });
}
