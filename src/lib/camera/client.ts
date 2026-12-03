import { XMLParser } from "fast-xml-parser";
import { DigestClient } from "./digest";
import { getConfig } from "@/config/env";
import type {
  ContinuousCommand,
  DeviceInfo,
  FocusCommand,
  Preset,
  PTZPosition,
  PTZRanges
} from "./types";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  trimValues: true
});

const XML_DECL = '<?xml version="1.0" encoding="UTF-8"?>';

/** Error type that carries a sanitized, browser-safe message. */
export class CameraError extends Error {
  constructor(
    message: string,
    readonly kind: "network" | "auth" | "device" | "timeout" | "unsupported",
    readonly status?: number
  ) {
    super(message);
    this.name = "CameraError";
  }
}

let clientSingleton: DigestClient | null = null;

function client(): DigestClient {
  const { camera } = getConfig();
  if (!clientSingleton) {
    clientSingleton = new DigestClient(camera.baseUrl, camera.username, camera.password, camera.timeoutMs);
  }
  return clientSingleton;
}

function channel(): number {
  return getConfig().camera.channel;
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

async function readText(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return "";
  }
}

async function ensureOk(res: Response, what: string): Promise<string> {
  if (res.status === 401 || res.status === 403) {
    throw new CameraError("Camera rejected the stored credentials or access scope.", "auth", res.status);
  }
  const text = await readText(res);
  if (!res.ok) {
    throw new CameraError(`Camera returned HTTP ${res.status} for ${what}.`, "device", res.status);
  }
  // ISAPI wraps success/failure in ResponseStatus for command endpoints.
  if (text.includes("<ResponseStatus")) {
    const parsed = safeParse(text);
    const rs = parsed?.ResponseStatus;
    const code = String(rs?.statusCode ?? "");
    if (code && code !== "1") {
      const sub = rs?.subStatusCode ?? "unknown";
      throw new CameraError(`Camera rejected the command (${sub}).`, "device", res.status);
    }
  }
  return text;
}

function safeParse(text: string): any {
  try {
    return parser.parse(text);
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Read-only                                                          */
/* ------------------------------------------------------------------ */

export async function getDeviceInfo(): Promise<DeviceInfo> {
  const res = await client().fetch("/ISAPI/System/deviceInfo");
  const text = await ensureOk(res, "deviceInfo");
  const d = safeParse(text)?.DeviceInfo ?? {};
  return {
    deviceName: String(d.deviceName ?? ""),
    model: String(d.model ?? ""),
    serialNumber: String(d.serialNumber ?? ""),
    firmwareVersion: String(d.firmwareVersion ?? ""),
    firmwareReleasedDate: String(d.firmwareReleasedDate ?? ""),
    encoderVersion: String(d.encoderVersion ?? ""),
    macAddress: String(d.macAddress ?? "")
  };
}

export async function getPosition(): Promise<PTZPosition> {
  const res = await client().fetch(`/ISAPI/PTZCtrl/channels/${channel()}/status`);
  const text = await ensureOk(res, "PTZ status");
  const high = safeParse(text)?.PTZStatus?.AbsoluteHigh ?? {};
  return {
    elevation: Number(high.elevation ?? 0),
    azimuth: Number(high.azimuth ?? 0),
    zoom: Number(high.absoluteZoom ?? 0)
  };
}

export async function getRanges(): Promise<PTZRanges> {
  const res = await client().fetch(`/ISAPI/PTZCtrl/channels/${channel()}/capabilities`);
  const text = await ensureOk(res, "PTZ capabilities");
  const cap = safeParse(text)?.PTZChanelCap ?? {};
  const range = (node: any, lo: string, hi: string) => ({
    min: Number(node?.[lo] ?? 0),
    max: Number(node?.[hi] ?? 0)
  });
  return {
    panAbsolute: range(cap.AbsolutePanTiltPositionSpace?.XRange, "Min", "Max"),
    tiltAbsolute: range(cap.AbsolutePanTiltPositionSpace?.YRange, "Min", "Max"),
    zoomAbsolute: range(cap.AbsoluteZoomPositionSpace?.ZRange, "Min", "Max"),
    panContinuous: range(cap.ContinuousPanTiltSpace?.XRange, "Min", "Max"),
    tiltContinuous: range(cap.ContinuousPanTiltSpace?.YRange, "Min", "Max"),
    zoomContinuous: range(cap.ContinuousZoomSpace?.ZRange, "Min", "Max"),
    maxPresets: Number(cap.maxPresetNum ?? 0),
    maxPatrols: Number(cap.maxPatrolNum ?? 0),
    maxPatterns: Number(cap.maxPatternNum ?? 0)
  };
}

export async function getPresets(): Promise<Preset[]> {
  const res = await client().fetch(`/ISAPI/PTZCtrl/channels/${channel()}/presets`);
  const text = await ensureOk(res, "preset list");
  const list = safeParse(text)?.PTZPresetList?.PTZPreset;
  return asArray<any>(list)
    .map((p) => ({
      id: Number(p?.id ?? 0),
      name: String(p?.presetName ?? ""),
      enabled: String(p?.enabled ?? "true") === "true",
      elevation: Number(p?.AbsoluteHigh?.elevation ?? 0),
      azimuth: Number(p?.AbsoluteHigh?.azimuth ?? 0),
      zoom: Number(p?.AbsoluteHigh?.absoluteZoom ?? 0)
    }))
    .filter((p) => p.id > 0);
}

/* ------------------------------------------------------------------ */
/* Commands                                                          */
/* ------------------------------------------------------------------ */

export async function moveContinuous(cmd: ContinuousCommand): Promise<void> {
  const body = `${XML_DECL}<PTZData><pan>${cmd.pan}</pan><tilt>${cmd.tilt}</tilt><zoom>${cmd.zoom}</zoom></PTZData>`;
  const res = await client().fetch(`/ISAPI/PTZCtrl/channels/${channel()}/continuous`, {
    method: "PUT",
    contentType: "application/xml",
    body
  });
  await ensureOk(res, "continuous move");
}

/** Stops every continuous axis. Called on release, error and safety timeout. */
export async function stopMotion(): Promise<void> {
  await moveContinuous({ pan: 0, tilt: 0, zoom: 0 });
}

export async function moveAbsolute(position: PTZPosition): Promise<void> {
  const body =
    `${XML_DECL}<PTZData><AbsoluteHigh>` +
    `<elevation>${Math.round(position.elevation)}</elevation>` +
    `<azimuth>${Math.round(position.azimuth)}</azimuth>` +
    `<absoluteZoom>${Math.round(position.zoom)}</absoluteZoom>` +
    `</AbsoluteHigh></PTZData>`;
  const res = await client().fetch(`/ISAPI/PTZCtrl/channels/${channel()}/absolute`, {
    method: "PUT",
    contentType: "application/xml",
    body
  });
  await ensureOk(res, "absolute move");
}

export async function goToPreset(id: number): Promise<void> {
  const res = await client().fetch(`/ISAPI/PTZCtrl/channels/${channel()}/presets/${id}/goto`, {
    method: "PUT",
    contentType: "application/xml",
    body: `${XML_DECL}<PTZPreset><id>${id}</id></PTZPreset>`
  });
  await ensureOk(res, "preset goto");
}

export async function savePreset(id: number, name: string): Promise<void> {
  const body = `${XML_DECL}<PTZPreset><id>${id}</id><presetName>${escapeXml(name)}</presetName></PTZPreset>`;
  const res = await client().fetch(`/ISAPI/PTZCtrl/channels/${channel()}/presets/${id}`, {
    method: "PUT",
    contentType: "application/xml",
    body
  });
  await ensureOk(res, "preset save");
}

export async function deletePreset(id: number): Promise<void> {
  const res = await client().fetch(`/ISAPI/PTZCtrl/channels/${channel()}/presets/${id}`, {
    method: "DELETE"
  });
  await ensureOk(res, "preset delete");
}

export async function controlFocus(command: FocusCommand): Promise<void> {
  if (!getConfig().camera.enableFocus) {
    throw new CameraError(
      "Focus control is disabled for this device profile.",
      "unsupported"
    );
  }
  const body = `${XML_DECL}<FocusData><focus>${command}</focus></FocusData>`;
  const res = await client().fetch(`/ISAPI/System/Video/inputs/channels/${channel()}/focus`, {
    method: "PUT",
    contentType: "application/xml",
    body
  });
  await ensureOk(res, "focus control");
}

export async function getSnapshot(channel = 101): Promise<{ data: Uint8Array; contentType: string }> {
  const res = await client().fetch(`/ISAPI/Streaming/channels/${channel}/picture`, {
    accept: "image/jpeg"
  });
  if (!res.ok) {
    throw new CameraError(`Snapshot failed with HTTP ${res.status}.`, "device", res.status);
  }
  const buf = new Uint8Array(await res.arrayBuffer());
  return { data: buf, contentType: res.headers.get("content-type") ?? "image/jpeg" };
}

/**
 * Opens the camera's native MJPEG stream (`httpPreview`) and returns the raw
 * multipart response. Verified on this device: 102 ≈ 13 fps at 352×288,
 * 103 ≈ 720p, 101 ≈ 1080p.
 */
export async function openMjpegStream(channel: number, signal: AbortSignal): Promise<Response> {
  const res = await client().fetch(`/ISAPI/Streaming/channels/${channel}/httpPreview`, {
    accept: "multipart/x-mixed-replace",
    timeoutMs: null,
    signal
  });
  if (!res.ok || !res.body) {
    throw new CameraError(`Live stream failed with HTTP ${res.status}.`, "device", res.status);
  }
  return res;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
