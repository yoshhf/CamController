# 06 — Network Analysis

Captured with REA browser instrumentation while using the camera web UI.
Values that identify a live session (sessionID, challenge, salt, `SessionTag`,
cookie values, digest headers) are deliberately omitted.

## Transaction patterns

| Flow | Pattern |
| --- | --- |
| Login | `GET /ISAPI/Security/sessionLogin/capabilities` → `POST /ISAPI/Security/sessionLogin` |
| Post-login | every request + `SessionTag: <session id>` header |
| Device info | `GET /ISAPI/System/deviceInfo` |
| Capabilities | `GET /ISAPI/PTZCtrl/capabilities`, `GET /ISAPI/PTZCtrl/channels/1/capabilities` |
| Status poll | `GET /ISAPI/PTZCtrl/channels/1/status` (periodic while the PTZ tab is open) |
| PTZ move | `PUT /ISAPI/PTZCtrl/channels/1/continuous` on press; again with zeros on release |
| Presets | `GET …/presets`, `PUT …/presets/{id}/goto`, `PUT …/presets/{id}` |
| Streams | `GET /ISAPI/Streaming/channels` (channel list), snapshot JPEG `…/101/picture` |
| Logout | `GET /ISAPI/Security/sessionLogout` |

All traffic is **plain HTTP** to `192.168.8.250:80`. There is no CDN traffic:
the UI is fully self-hosted.

## Content shapes

- Requests are XML with a UTF-8 declaration and a root element named after the
  operation (`<PTZData>`, `<PTZPreset>`, `<SessionLogin>`, `…`).
- Success responses wrap `<ResponseStatus>` with `statusCode 1` /
  `subStatusCode ok`.
- Command endpoints are tolerant of `?format=json`, but the device still
  answers XML for the PTZ controls; we parse XML.

## Implications

1. Only the server needs to reach the camera. Phones hit the Next.js app only.
2. Digest works for every operation we use, so no session bookkeeping is needed.
3. Periodic `status` polling at 3 s is consistent with the camera UI's own load.
