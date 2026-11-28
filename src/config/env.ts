/**
 * Server-only configuration. Never import this into a client component.
 * Values come from .env.local; validated and mapped into a typed object.
 */

export interface CameraConfig {
  baseUrl: string;
  username: string;
  password: string;
  channel: number;
  timeoutMs: number;
  maxContinuousMoveMs: number;
  enableFocus: boolean;
}

export type StreamMode = "webrtc" | "mse" | "hls" | "mp4" | "mjpeg";

/** Allowed player modes for go2rtc; it picks the best supported one and falls back on failure. */
export type StreamModes = string;

export interface StreamConfig {
  baseUrl: string;
  src: string;
  mode: StreamModes;
}

export interface AppConfig {
  password: string;
  authSecret: string;
  camera: CameraConfig;
  /** Live preview via go2rtc (optional). Null = snapshot-only preview. */
  stream: StreamConfig | null;
}

const STREAM_MODES: readonly StreamMode[] = ["webrtc", "mse", "hls", "mp4", "mjpeg"];

function readStream(): StreamConfig | null {
  const raw = process.env.GO2RTC_BASE_URL?.trim();
  if (!raw) return null;

  const baseUrl = raw.replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+$/i.test(baseUrl)) {
    throw new Error("GO2RTC_BASE_URL must be an http(s) origin like http://192.168.8.10:1984");
  }

  const src = process.env.GO2RTC_STREAM_SRC?.trim();
  if (!src) {
    throw new Error("GO2RTC_STREAM_SRC is required when GO2RTC_BASE_URL is set (e.g. kamera).");
  }
  if (!/^[\w.\-: ]+$/.test(src)) {
    throw new Error("GO2RTC_STREAM_SRC may only contain letters, digits, dot, dash, colon, underscore and space.");
  }

  // Comma list of allowed modes, e.g. "webrtc,mse". go2rtc picks the best one.
  const mode = (process.env.GO2RTC_STREAM_MODE?.trim().toLowerCase() || "webrtc,mse") as StreamModes;
  const parts = mode.split(",").map((m) => m.trim());
  if (parts.length === 0 || parts.some((m) => !STREAM_MODES.includes(m as StreamMode))) {
    throw new Error(`GO2RTC_STREAM_MODE must be a comma list of: ${STREAM_MODES.join(", ")}`);
  }

  return { baseUrl, src, mode: parts.join(",") };
}

function required(name: string): string {
  const v = process.env[name];
  if (!v || v.trim() === "") {
    throw new Error(
      `Missing required environment variable ${name}. Copy .env.example to .env.local and fill it in.`
    );
  }
  return v;
}

function num(name: string, fallback: number): number {
  const v = process.env[name];
  if (!v) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`Environment variable ${name} must be a positive number.`);
  }
  return n;
}

let cached: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (cached) return cached;

  const baseUrl = required("CAMERA_BASE_URL").replace(/\/+$/, "");
  // Guard: only http(s) camera URLs are accepted.
  if (!/^https?:\/\/[^\s/]+$/i.test(baseUrl)) {
    throw new Error("CAMERA_BASE_URL must be an http(s) origin like http://192.168.8.250");
  }

  const rawChannel = num("CAMERA_CHANNEL", 1);
  if (!Number.isInteger(rawChannel)) {
    throw new Error("CAMERA_CHANNEL must be an integer.");
  }

  cached = {
    password: required("APP_PASSWORD"),
    authSecret: required("APP_AUTH_SECRET"),
    camera: {
      baseUrl,
      username: required("CAMERA_USERNAME"),
      password: required("CAMERA_PASSWORD"),
      channel: rawChannel,
      timeoutMs: num("CAMERA_TIMEOUT_MS", 8000),
      maxContinuousMoveMs: num("MAX_CONTINUOUS_MOVE_MS", 8000),
      enableFocus: process.env.CAMERA_ENABLE_FOCUS === "true"
    },
    stream: readStream()
  };
  return cached;
}
