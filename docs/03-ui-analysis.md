# 03 — UI Analysis (camera web UI)

Observation of the authenticated SPA at `http://192.168.8.250/doc/index.html#/`
(Vue 2 + Element UI, hash routing). Screenshots taken during discovery were
kept out of the repository; this document is descriptive.

## Top-level structure

Hash routes observed from the SPA bundle and menu:

| Route | Purpose |
| --- | --- |
| `#/portal/login` | Login form (User Name / Password / login button) |
| `#/preview` | Live view + PTZ panel (default after login) |
| `#/playback` | Recorded video playback |
| `#/display` | Application display layout |
| `#/vca` | Smart / event configuration |
| `#/config` | Device configuration tree |
| `#/maintenance` | Maintenance (logs, upgrade, reboot) |

## Login page

- Inputs: `input[placeholder='User Name']`, `input[placeholder='Password']`
- Submit: `button.login-btn`
- After login the app routes to `#/preview`.
- A “change default password” dialog may appear; it can be cancelled and does
  not block ISAPI reads.

## Live view page (`#/preview`)

- Video canvas rendered by a local plugin/WebSocket agent (see 05).
- PTZ pad with 8 directions + center, slow/fast speed toggle.
- Zoom in/out, focus near/far, iris controls.
- Preset list (up to 300 per capabilities), with call/set/delete actions.
- Patrols 1–8 and Patterns 1–4 panels.
- The pad issues `PUT /ISAPI/PTZCtrl/channels/1/continuous` on press and a
  zero-velocity variant on release.

## Configuration

Standard Hikvision tree: Network, Image, Video/Audio, Event, Storage, System,
Security, PTZ (limits, park actions, power-up). Configuration was **not
modified** during discovery.

## Design takeaways used in our controller

- Dark theme, card-per-function layout — reused.
- Direction pad with press-and-hold — reused, with explicit STOP and an
  automatic safety stop.
- Preset tiles with name + go action — reused, plus delete confirmation.
- Status readouts (pan/tilt/zoom) near the pad — reused.
