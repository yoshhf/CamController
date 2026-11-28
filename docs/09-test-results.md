# 09 — Test Results

All tests were run from the control PC against the real camera
(`192.168.8.250`) with the user's approval for the physical parts.
Dates: 2026-11-22.

## Camera (direct, Digest)

| # | Test | Result |
| --- | --- | --- |
| 1 | `GET /ISAPI/System/deviceInfo` with Digest | 200, full device block |
| 2 | `GET …/PTZCtrl/channels/1/status` | 200 (elevation 131 / azimuth 3568 / zoom 10) |
| 3 | `GET …/presets`, `…/patrols`, `…/patterns`, capabilities | 200 |
| 4 | `PUT …/continuous` zero-velocity | 200 `statusCode 1`, no movement |
| 5 | Pan right @20 for 1.5 s, then stop | azimuth 3568 → 25, stable ✔ |
| 6 | Tilt up (−20) for 1 s, then stop | elevation 131 → 110, stable ✔ |
| 7 | Zoom in (+30) for 1.2 s, then stop | zoom 10 → 28, stable ✔ |
| 8 | `PUT …/presets/1/goto` | returns to preset “utama” exactly ✔ |
| 9 | `PUT …/absolute` (elev 200 / azim 1000 / zoom 20) | reaches and reports target ✔ |
| 10 | `PUT …/gotoPosition?format=json` | HTTP 400 (not supported) |
| 11 | Focus / iris endpoints | HTTP 403 with this account/firmware |
| 12 | Sign convention check | `+pan` = right; `−tilt` = up; `+zoom` = in |
| 13 | Snapshot `…/101/picture` | 200 `image/jpeg`, ~220 KB |

## Application (through the Next.js server)

| # | Test | Result |
| --- | --- | --- |
| 14 | Cross-origin `POST /api/auth/login` (foreign Origin) | **403** rejected ✔ |
| 15 | Wrong app password | 401 ✔ |
| 16 | `GET /api/camera/status` without session | 401 ✔ |
| 17 | Login with correct app password | 200, `HttpOnly` cookie set ✔ |
| 18 | `GET /api/camera/status` with session | 200, live position + device ✔ |
| 19 | `GET /api/camera/capabilities` | 200, matches camera XML ✔ |
| 20 | `GET /api/camera/presets` | 200, 39 presets ✔ |
| 21 | `GET /api/camera/snapshot` | 200 `image/jpeg` ✔ |
| 22 | `POST /api/camera/ptz/move` pan 10 → stop | 200 / 200; azimuth 3568→3570 stable ✔ |
| 23 | `POST /api/camera/ptz/absolute` | 200; position reached ✔ |
| 24 | `POST /api/camera/presets/goto` id 1 | 200; camera at “utama” ✔ |
| 25 | Invalid bodies (all-zero move, pan 500, elevation 5000) | 400 each ✔ |
| 26 | Type check + production build | clean ✔ |

## Not yet exercised

- Save / delete preset through the app (endpoints verified with Digest, UI
  paths implemented but awaiting a user-approved write test).
- Focus through the app (blocked by camera 403; route disabled by default).
- Patrol / pattern control (read-only so far).

## UI-level QA (browser, real input events)

Run with headless Chrome + CDP against the production build:

| # | Test | Result |
| --- | --- | --- |
| 27 | Login screen renders; login through the form works | ✔ |
| 28 | Snapshot loads in the preview at all viewports | ✔ (1920×1080 JPEG) |
| 29 | No horizontal overflow at 360/390/430/768/1366/1920 px | ✔ (0 px overflow) |
| 30 | Real mouse press-and-hold on “→” (Input.dispatchMouseEvent) | camera moved; azimuth 3568 → 1 while held ✔ |
| 31 | Release triggers verified stop; position stable after | azimuth 4, stable ✔ |
| 32 | STOP button via UI click | ✔ |
| 33 | Preset “Pergi” via UI click | returned to preset 1 exactly ✔ |
| 34 | Touch targets after fix | preset actions 67×38 px, D-pad 64×64 px, STOP 64×64 px ✔ |
| 35 | Absolute form seeds itself from the live camera position | ✔ |

Viewports audited: 360×800, 390×844, 430×932, 768×1024, 1366×768, 1920×1080
(portrait + landscape + mobile emulation). Local screenshots for reference are
in `docs/screenshots/` (kept out of git; they show the camera's view).

## Regression checklist for future changes

1. `npm run typecheck` and `npm run build`.
2. Login / logout / wrong-password flows.
3. Status, capabilities, presets, snapshot fetches.
4. One approved short pan + stop, and one preset goto.
5. Confirm `Origin` rejection with a foreign `Origin` header.
