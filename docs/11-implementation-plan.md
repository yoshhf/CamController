# 11 — Implementation Plan

## Done

1. **Discovery (Phase A)** — login flow, dashboard, PTZ/preset/patrol panels,
   DOM/CSS/assets, JS endpoint table, network patterns. Findings written up in
   `docs/02`…`docs/06`.
2. **API validation (Phase B)** — every read and every write used by the app was
   exercised on the device; sign conventions measured; unsupported paths
   (focus/iris, `gotoPosition?format=json`) recorded.
3. **Architecture (Phase C)** — server-only camera access, verified stop
   lifecycle, zod validation, rate limiting, same-origin checks.
4. **Development (Phase D)** — Next.js 15 app with login, status, live MJPEG
   preview with quality switch, full-HD photo download, PTZ pad, zoom,
   absolute goto, home, preset list/call/save/delete, and a draggable/resizable
   panel layout that persists per device.
5. **QA (Phase E)** — typecheck, production build, API-level e2e, security
   checks, live-preview bandwidth, photo download, drag/resize, and mobile
   viewport checks. See `09-test-results.md`.

## Remaining / optional

| Item | Notes |
| --- | --- |
| Save/delete preset live test | Needs one user-approved write (creates a test preset id) |
| Patrol / pattern control | Endpoints verified read-only; UI panel not built |
| RTSP/HLS live view | Not needed: native MJPEG `httpPreview` is used |
| Focus / iris | Blocked by camera 403 with this account; revisit only if a role/permission change is acceptable |
| HTTPS in LAN | Out of scope; plain HTTP on a trusted LAN, documented in README |
| Auto-discover camera | Not needed; camera IP is fixed |

## Guardrails kept throughout

- No camera configuration changes.
- No credentials in source, docs, screenshots or logs.
- Physical movement only short, controlled, and user-approved.
- Stop is verified, never assumed.
