# 01 — Device Overview

## Target

| Item | Value |
| --- | --- |
| Camera URL (web UI) | `http://192.168.8.250/` (SPA entry `/doc/index.html#/portal/login`) |
| Model | DS-2DE4225IW-DE |
| Device type | IPDome (PTZ dome) |
| Serial | `DS-2DE4225IW-DE20240111AAWRAZ1861480` |
| MAC | `e8:a0:ed:93:f8:b8` |
| Firmware | V5.8.0, build 230519 |
| Encoder | V7.3, build 230112 |
| Boot | V1.3.4 |
| Platform | H8 |
| Firmware info string | `B-R-H8-0` |
| telecontrolID | 88 |
| Account | `admin` (credentials live only in `.env.local`) |

Evidence: `GET /ISAPI/System/deviceInfo` (HTTP Digest) and the authenticated
web UI. Firmware details were read directly from the device, not inferred.

## PTZ capabilities (verified)

`GET /ISAPI/PTZCtrl/channels/1/capabilities`:

| Capability | Range |
| --- | --- |
| Absolute pan (X) | 0 – 3600 (0.1° units) |
| Absolute tilt (Y) | 0 – 900 (0.1° units) |
| Absolute zoom (Z) | 10 – 250 |
| Continuous pan / tilt / zoom | −100 … 100 |
| Presets | 300 |
| Patrols | 8 |
| Patterns | 4 |
| Preset name | supported, max length 20 |
| Control protocol | PELCO-D (device default) |
| Time tasks | 10 |

## Current state at discovery time

- Configured presets: **39** (`GET /ISAPI/PTZCtrl/channels/1/presets`), including
  `utama`, `MIMBAR`, `WL TENGAH`, `PERJAMUAN`, `MUSIK`, `SINGER`, `GITARR` …
- Resting position (preset 1 “utama”): pan 3568, tilt 131, zoom 10.
- Snapshot endpoint works and returns JPEG: `GET /ISAPI/Streaming/channels/101/picture`.

## Coordinate conventions (measured, not assumed)

| Action | Result |
| --- | --- |
| `pan = +` | azimuth increases (turns right) |
| `tilt = +` | elevation decreases (lens moves down) |
| `tilt = −` | elevation increases (lens moves up) |
| `zoom = +` | zooms in |

The controller UI maps “up” to negative tilt accordingly.

## Host environment

| Item | Value |
| --- | --- |
| Control PC LAN IP | `192.168.8.10` |
| Next.js app port | 3000 |
| App URL for phones | `http://192.168.8.10:3000` |

## Constraints confirmed

- No configuration change was made on the camera during discovery.
- The camera exposes ISAPI over plain HTTP on the LAN (no TLS on this port).
