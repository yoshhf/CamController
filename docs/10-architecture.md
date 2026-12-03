# 10 — Architecture

## Overview

```
Phone / laptop browser
   │  http://192.168.8.10:3000   (LAN only)
   ▼
Next.js (Node) — UI + /api/camera/* + /api/auth/*
   │  Digest auth, XML, server-side only
   ▼
Hikvision DS-2DE4225IW-DE — http://192.168.8.250  (ISAPI)
```

## Principles

1. **Credentials never reach the browser.** Only the Next.js server holds the
   camera password (from `.env.local`) and attaches Digest headers.
2. **No generic proxy.** Each `/api/camera/*` route validates its input with
   zod and forwards a fixed command. The browser cannot choose URLs.
3. **Verified stop.** Every release path (pointer up/cancel/lost-capture,
   blur, tab hide, safety timer) routes through `/api/camera/ptz/stop`, and a
   failed stop surfaces a visible error instead of assuming success.
4. **Fail closed.** Missing env vars throw at startup; camera errors map to
   sanitized 4xx/5xx messages without leaking credentials.

## Module map

```
src/
├── app/
│   ├── page.tsx                 # session gate + shell (client)
│   ├── layout.tsx, globals.css  # dark theme, panels, layout, video styles
│   └── api/
│       ├── auth/login|logout|session     # app session (HMAC cookie)
│       └── camera/
│           ├── status|capabilities|presets
│           ├── snapshot|stream           # JPEG + MJPEG proxies
│           └── ptz/move|stop|absolute, presets/goto|save|delete, focus
├── components/
│   ├── LoginView.tsx
│   ├── camera/PreviewPanel|PtzPanel|PresetPanel
│   ├── layout/TopBar|ResizableLayout|Panel
│   └── ui/Toasts|Dialog
├── config/env.ts                # validated env, fail-fast
├── lib/
│   ├── camera/digest.ts         # RFC 7616 Digest client (MD5, qop=auth)
│   ├── camera/client.ts         # typed camera operations (XML in/out)
│   ├── camera/types.ts
│   ├── client/                  # types, fetch wrapper, layout model, hooks
│   ├── auth.ts                  # HMAC-signed cookie helpers
│   ├── validation.ts            # zod schemas, device-accurate limits
│   └── security/guard.ts|api.ts # auth, rate limit, origin check, error map
```

## Request lifecycle (example: user holds “right”)

1. Browser `pointerdown` → `POST /api/camera/ptz/move { pan: 20, tilt: 0, zoom: 0 }`.
2. Route checks session cookie, same-origin, rate limit; zod validates.
3. `moveContinuous` builds the XML and `DigestClient` handles the 401
   challenge automatically.
4. Camera answers `statusCode 1`; route returns `{ ok: true }`.
5. A client-side safety timer (≤ `MAX_CONTINUOUS_MOVE_MS`, UI cap 5 s) fires
   `POST /api/camera/ptz/stop` if the button is still held.
6. `pointerup` / `pointercancel` / `lostpointercapture` / window blur / tab
   hide each trigger the same verified stop.

## Concurrency

Movement commands are not queued: a new direction replaces the pending state,
and every path converges on Stop. The server additionally enforces
`MAX_CONTINUOUS_MOVE_MS` from env as the hard upper bound.

## Live preview

```
<img src="/api/camera/stream?ch=103">
   → route validates ch ∈ {101,102,103} and session cookie
   → openMjpegStream() attaches Digest and streams the camera's
     multipart/x-mixed-replace body through unchanged
   → 10-minute server cap; the client recycles the <img> every 4 minutes
```

- The browser never contacts the camera; MJPEG frames pass through the Node
  route. Default quality is 103 (1280×720) to keep phone traffic low.
- The camera serves **one** preview at a time. The route serializes starts:
  a new request aborts the previous upstream, waits ~0.9 s for the camera to
  free the slot, then opens (with one retry). This matters because browsers do
  not abort an `<img>` MJPEG request when the element is removed or its `src`
  changes, so without arbitration a quality switch or reload would leave the
  old stream holding the camera.
- Switching quality shows a snapshot immediately, then returns to live after
  ~2.5 s; there is never a blank preview.
- “Tajam” (101) never opens an MJPEG stream: the camera's `httpPreview` for
  channel 101 serves 352×288 on this device, so the panel shows full-resolution
  1920×1080 snapshots at ~1 fps instead. “Hemat” (102) and “Sedang” (103) are
  true live streams.
- Pausing: the `<img>` is only mounted while the tab is visible and the panel
  intersects the viewport, so hidden tabs do not keep pulling frames.
- Failure path: the route retries once; the client then retries with backoff
  (1 s / 2.5 s / 4.5 s) before settling on snapshot polling at 1 s (400 ms for
  352×288). A visible SNAPSHOT badge and “Coba live lagi” remain.
- If the camera rejects the stream, the route returns a sanitized 502; the
  browser sees an image error, which triggers the fallback above.

## Photo capture

1. The button (or `F2`) calls `GET /api/camera/snapshot?ch=101` — always stream
   101, i.e. 1920×1080, regardless of preview quality.
2. The route fetches the JPEG with Digest and returns it inline.
3. The browser wraps the response in a `Blob`, creates an object URL, and
   clicks a temporary `<a download="ptz-YYYYMMDD-HHmmss.jpg">`.
4. The same object URL feeds a thumbnail in the session gallery; old URLs are
   revoked when they fall out of the 8-item list.

No file is written on the server; the camera password never reaches the
browser.

## Layout persistence

- `lib/client/layout.ts` owns the model: ordered panels (`preview`, `ptz`,
  `presets`), each with a 1–2 column span and an optional pixel height.
- Desktop uses a 2-column CSS grid; below 900 px the grid collapses to one
  column and spans are ignored.
- Reorder happens once on pointer release, using geometry captured at drag
  start (reordering mid-drag would move the grip in the DOM and drop pointer
  capture). Height is dragged from the bottom edge; the corner also switches
  span on desktop. The same handlers work with touch (`touch-action: none`),
  so phones can reorder and resize too.
- State is sanitized on load and stored in `localStorage` (`ptz.layout.v1`),
  so each phone/laptop keeps its own arrangement. Presets and the lock flag
  are part of the same record.
## Extensibility

- Patrols / patterns: add `src/lib/camera/client.ts` ops + routes + UI panel
  (endpoints already verified read-only).
- RTSP/HLS: not used; the camera's native MJPEG `httpPreview` already gives a
  live picture without a transcoder. A transcoder would only be needed for
  lower latency or multi-viewer fan-out.
