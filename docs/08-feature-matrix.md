# 08 — Feature Matrix

Status legend: **Implemented+tested** (works end to end on the real device),
**Implemented** (code present, exercised only against the API), **Digest-only**
(validated with Digest, not wired to UI), **Out of scope**.

| Camera feature | Camera endpoint | Controller route | UI | Status |
| --- | --- | --- | --- | --- |
| Device info | `GET /ISAPI/System/deviceInfo` | `GET /api/camera/status` | header | Implemented+tested |
| Position readout | `GET …/PTZCtrl/channels/1/status` | `GET /api/camera/status` | readout tiles | Implemented+tested |
| Capabilities | `GET …/capabilities` | `GET /api/camera/capabilities` | limits in inputs | Implemented+tested |
| Pan / tilt continuous | `PUT …/continuous` | `POST /api/camera/ptz/move` | D-pad hold | Implemented+tested |
| Stop | `PUT …/continuous` (zeros) | `POST /api/camera/ptz/stop` | STOP + auto-stop | Implemented+tested |
| Zoom in/out | `PUT …/continuous` (`zoom`) | `POST /api/camera/ptz/move` | Zoom +/− | Implemented+tested |
| Absolute goto | `PUT …/absolute` | `POST /api/camera/ptz/absolute` | numeric form | Implemented+tested |
| Preset list | `GET …/presets` | `GET /api/camera/presets` | preset tiles | Implemented+tested |
| Go to preset | `PUT …/presets/{id}/goto` | `POST /api/camera/presets/goto` | “Pergi” button | Implemented+tested |
| Save preset | `PUT …/presets/{id}` | `POST /api/camera/presets/save` | save form | Implemented (not yet run against device) |
| Delete preset | `DELETE …/presets/{id}` | `POST /api/camera/presets/delete` | delete + confirm | Implemented (not yet run against device) |
| Home | preset `1/goto` | `POST /api/camera/presets/goto` | “Home” button | Implemented+tested |
| Snapshot preview | `GET …/101/picture` | `GET /api/camera/snapshot` | preview pane | Implemented+tested |
| Focus near/far | `/ISAPI/System/Video/inputs/channels/1/focus` | `POST /api/camera/focus` | hidden unless enabled | Blocked: HTTP 403 on this firmware |
| Iris control | `/ISAPI/System/Video/inputs/channels/1/iris` | — | — | Blocked: HTTP 403 |
| RTSP live stream | `rtsp://…` (via camera's local plugin) | — | — | Out of scope (needs proprietary plugin); snapshot used instead |
| Patrols | `GET/PUT …/patrols` | — | — | Digest-only listed (read); control not built |
| Patterns | `GET/PUT …/patterns` | — | — | Digest-only listed (read); control not built |
| PTZ limits / park action | `…/PTZCtrl/channels/1/*` config | — | — | Out of scope (would change device config) |
| Camera configuration | `/ISAPI/System/*`, `/ISAPI/Image/*` | — | — | Out of scope by design |

Deliberately not built: anything that changes camera configuration, user
accounts, or network settings.
