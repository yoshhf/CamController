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
│   ├── page.tsx                 # login + controller + presets (client)
│   ├── layout.tsx, globals.css  # dark theme shell
│   └── api/
│       ├── auth/login|logout|session     # app session (HMAC cookie)
│       └── camera/
│           ├── status|capabilities|presets|snapshot
│           └── ptz/move|stop|absolute, presets/goto|save|delete, focus
├── config/env.ts                # validated env, fail-fast
├── lib/
│   ├── camera/digest.ts         # RFC 7616 Digest client (MD5, qop=auth)
│   ├── camera/client.ts         # typed camera operations (XML in/out)
│   ├── camera/types.ts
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

## Extensibility

- Patrols / patterns: add `src/lib/camera/client.ts` ops + routes + UI panel
  (endpoints already verified read-only).
- RTSP live view: only feasible with a transcoder (e.g. MediaMTX → HLS) run on
  the same PC; the app would embed an `<video>`/HLS player. Not required for
  the current scope.
