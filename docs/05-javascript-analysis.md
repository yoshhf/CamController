# 05 — JavaScript Analysis

The camera UI is a webpack bundle. The authoritative endpoint table lives in
`main_chunk`, keyed by logical operation, with URL templates and required
parameters. Extracting it removed all guesswork about paths and body shapes.

## Endpoint table (excerpt, verbatim paths)

```
PTZControl        : %s%s:%s/ISAPI/PTZCtrl/channels/%s/continuous
PTZAuto           : %s%s:%s/ISAPI/PTZCtrl/channels/%s/autoPan
externalPtzControl: %s%s:%s/ISAPI/PTZCtrl/channels/%s/continuous
PTZCtrlSave       : %s%s:%s/ISAPI/PTZCtrl/channels/%s/savePosition?format=json
PTZCtrlGoTo       : %s%s:%s/ISAPI/PTZCtrl/channels/%s/gotoPosition?format=json
ptzControl        : %s%s:%s/ISAPI/PTZCtrl/channels/%s/continuous
ptzCap            : %s%s:%s/ISAPI/PTZCtrl/channels/%s/capabilities
ptzCtrlCap        : %s%s:%s/ISAPI/PTZCtrl/capabilities
PTZLockStatus     : %s%s:%s/ISAPI/PTZCtrl/channels/%s/PTZLockStatus?format=json
tiltSync          : %s%s:%s/ISAPI/PTZCtrl/tiltSync?format=json
sensorReset       : %s%s:%s/ISAPI/Panorama/sensorReset
sessionLoginCap   : /ISAPI/Security/sessionLogin/capabilities
sessionLogout     : /ISAPI/Security/sessionLogout
token             : /ISAPI/Security/token?format=json
```

`PTZInfo` (absolute position) is written as a config object, using this XML
shape found in the bundle:

```xml
<PTZData>
  <AbsoluteHigh>
    <elevation>…</elevation>
    <azimuth>…</azimuth>
    <absoluteZoom>10</absoluteZoom>
  </AbsoluteHigh>
</PTZData>
```

This confirms that absolute movement is a **state write** (config-style),
while relative movement is the `continuous` command.

## Helper layer

A vendor “SDK” layer wraps every call, e.g. `WSDK_GetDeviceConfigCache`,
`WSDK_GetDeviceInfo`, `getPTZCtrlCap()`, `getDeviceCapa()`. Feature gating is
driven by capability flags (for example PTZ lock support, SHTTP playback).

## Live view transport

The UI does **not** stream video over HTTP/WebSocket to the camera directly:

- It builds an `rtsp://<camera>:<port>/…` URL, and
- talks to a locally installed plugin agent over `ws://127.0.0.1:<port>`
  (`detectport` handshake, session-based).
- Some deployments use a secure websocket port for SHTTP playback.

Consequence for our controller: a browser-only live view would require that
proprietary local plugin. We therefore use the sanctioned snapshot endpoint
(`/ISAPI/Streaming/channels/101/picture`) for the preview, and leave RTSP as a
documented optional extension with the camera port confirmed by the user.

## Findings that shaped the implementation

1. Continuous control = `PUT …/continuous` with `pan`/`tilt`/`zoom`
   (verified live; see test results).
2. Absolute goto = `<PTZData><AbsoluteHigh>` write.
3. Preset call = `PUT …/presets/{id}/goto`.
4. No `focus` endpoint was reachable with this account/firmware (403), so
   focus is disabled by default in our app (`CAMERA_ENABLE_FOCUS=false`).
5. Snapshots are plain JPEG over ISAPI and need no plugin.
