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

/**
 * Demo mode serves synthetic camera data (status, presets, snapshots) and
 * auto-authenticates, so the whole UI can be previewed without a real camera.
 * Enable with `DEMO_MODE=true` (e.g. in .env.local).
 */
export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === "true";
}

export function getConfig(): AppConfig {
  if (cached) return cached;

  const demo = isDemoMode();

  const baseUrlRaw = process.env.CAMERA_BASE_URL?.trim() || (demo ? "http://127.0.0.1" : "");
  if (!baseUrlRaw) {
    throw new Error(
      "Missing required environment variable CAMERA_BASE_URL. Copy .env.example to .env.local and fill it in."
    );
  }
  const baseUrl = baseUrlRaw.replace(/\/+$/, "");
  // Guard: only http(s) camera URLs are accepted.
  if (!/^https?:\/\/[^\s/]+$/i.test(baseUrl)) {
    throw new Error("CAMERA_BASE_URL must be an http(s) origin like http://192.168.8.250");
  }

  const rawChannel = demo && !process.env.CAMERA_CHANNEL ? 1 : num("CAMERA_CHANNEL", 1);
  if (!Number.isInteger(rawChannel)) {
    throw new Error("CAMERA_CHANNEL must be an integer.");
  }

  cached = {
    password: demo ? process.env.APP_PASSWORD?.trim() || "demo" : required("APP_PASSWORD"),
    authSecret: demo
      ? process.env.APP_AUTH_SECRET?.trim() || "demo-secret-change-me"
      : required("APP_AUTH_SECRET"),
    camera: {
      baseUrl,
      username: demo ? process.env.CAMERA_USERNAME?.trim() || "demo" : required("CAMERA_USERNAME"),
      password: demo ? process.env.CAMERA_PASSWORD ?? "demo" : required("CAMERA_PASSWORD"),
      channel: rawChannel,
      timeoutMs: num("CAMERA_TIMEOUT_MS", 8000),
      maxContinuousMoveMs: num("MAX_CONTINUOUS_MOVE_MS", 8000),
      enableFocus: process.env.CAMERA_ENABLE_FOCUS === "true"
    }
  };
  return cached;
}
