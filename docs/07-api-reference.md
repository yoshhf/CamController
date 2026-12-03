# 07 — API Reference (verified)

Every endpoint below was exercised against the real device during Phase B/C
validation. `BASE` = `http://192.168.8.250`, `ch` = PTZ channel (`1` here).

Authentication for all calls: HTTP Digest (`admin`), server-side only.

## Reads

| Operation | Call | Response |
| --- | --- | --- |
| Device info | `GET /ISAPI/System/deviceInfo` | `<DeviceInfo>` |
| PTZ global capabilities | `GET /ISAPI/PTZCtrl/capabilities` | `<PTZCtrlCap>`-style doc |
| Channel PTZ capabilities | `GET /ISAPI/PTZCtrl/channels/{ch}/capabilities` | `<PTZChanelCap>` |
| Position | `GET /ISAPI/PTZCtrl/channels/{ch}/status` | `<PTZStatus><AbsoluteHigh><elevation|azimuth|absoluteZoom>` |
| Preset list | `GET /ISAPI/PTZCtrl/channels/{ch}/presets` | `<PTZPresetList>` |
| Patrols | `GET /ISAPI/PTZCtrl/channels/{ch}/patrols` | list (read-only use) |
| Patterns | `GET /ISAPI/PTZCtrl/channels/{ch}/patterns` | list (read-only use) |
| Snapshot | `GET /ISAPI/Streaming/channels/101/picture` | `image/jpeg` |
| Live preview (MJPEG) | `GET /ISAPI/Streaming/channels/{101\|102\|103}/httpPreview` | `multipart/x-mixed-replace` |

## Writes

| Operation | Call | Body |
| --- | --- | --- |
| Continuous move / stop | `PUT /ISAPI/PTZCtrl/channels/{ch}/continuous` | `<PTZData><pan>−100…100</pan><tilt>−100…100</tilt><zoom>−100…100</zoom></PTZData>` |
| Absolute move | `PUT /ISAPI/PTZCtrl/channels/{ch}/absolute` | `<PTZData><AbsoluteHigh><elevation>0…900</elevation><azimuth>0…3600</azimuth><absoluteZoom>10…250</absoluteZoom></AbsoluteHigh></PTZData>` |
| Go to preset | `PUT /ISAPI/PTZCtrl/channels/{ch}/presets/{id}/goto` | `<PTZPreset><id>{id}</id></PTZPreset>` |
| Save preset | `PUT /ISAPI/PTZCtrl/channels/{ch}/presets/{id}` | `<PTZPreset><id>{id}</id><presetName>…</presetName></PTZPreset>` |
| Delete preset | `DELETE /ISAPI/PTZCtrl/channels/{ch}/presets/{id}` | — |

Notes:

- `<pan>` is azimuth: `+` = right. `<tilt>`: `+` = down, `−` = up.
  `<zoom>`: `+` = in.
- Success = HTTP 200 + `<ResponseStatus><statusCode>1</statusCode>`.
- `gotoPosition?format=json` (from the UI bundle) returned **HTTP 400** on this
  firmware when posted; the working path is the preset `goto` above.
- Focus endpoints `/ISAPI/System/Video/inputs/channels/1/focus` and `/iris`
  answered **403** with this account/firmware → disabled in the app.
- `httpPreview` is MJPEG over the same Digest auth. The camera serves **one
  preview stream at a time**: a second request while the first is still open
  answers 502. The app serializes stream starts in the proxy route, aborts the
  previous upstream, waits ~0.9 s, and retries once before giving up; the
  client then falls back to snapshot polling.
- Measured on this LAN: 102 ≈ 200 KB/s (≈13 fps), 103 ≈ 550 KB/s (≈5 fps).
- On this camera `httpPreview` for **101** returns 352×288 frames (verified
  directly with curl, not just through the app), while `…/101/picture` is
  1920×1080. The app therefore keeps “Tajam” on full-resolution **snapshots**
  (±1 fps) and uses 101 only for the full-resolution photo.

## Our HTTP surface (what phones call)

All under the Next.js app at `http://192.168.8.10:3000`:

| Method & path | Body | Purpose |
| --- | --- | --- |
| `POST /api/auth/login` | `{ password }` | app login, sets signed cookie |
| `POST /api/auth/logout` | — | clears cookie |
| `GET /api/auth/session` | — | `{ authenticated, camera, … }` |
| `GET /api/camera/status` | — | position + device + preset count |
| `GET /api/camera/capabilities` | — | ranges, limits |
| `GET /api/camera/presets` | — | preset list |
| `POST /api/camera/ptz/move` | `{ pan, tilt, zoom }` | continuous move (validated) |
| `POST /api/camera/ptz/stop` | `{}` | verified stop |
| `POST /api/camera/ptz/absolute` | `{ elevation, azimuth, zoom }` | absolute goto |
| `POST /api/camera/presets/goto` | `{ id }` | go to preset |
| `POST /api/camera/presets/save` | `{ id, name }` | save at current position |
| `POST /api/camera/presets/delete` | `{ id }` | delete preset |
| `GET /api/camera/snapshot` | `?ch=101\|102\|103&download=1` | JPEG proxy; `download=1` sets an attachment filename `ptz-YYYYMMDD-HHmmss.jpg` |
| `GET /api/camera/stream` | `?ch=101\|102\|103` | MJPEG proxy for live preview (validated channel, 10-minute cap) |
| `POST /api/camera/focus` | `{ command }` | only when `CAMERA_ENABLE_FOCUS=true` |

All routes require the app cookie except `login`; mutations also enforce a
same-origin check and per-route rate limits.
