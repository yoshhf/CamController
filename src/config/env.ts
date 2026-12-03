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

export interface AppConfig {
  password: string;
  authSecret: string;
  camera: CameraConfig;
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
    }
  };
  return cached;
}
