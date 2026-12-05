export interface PTZPosition {
  elevation: number;
  azimuth: number;
  zoom: number;
}

export interface Preset {
  id: number;
  name: string;
  enabled: boolean;
  elevation: number;
  azimuth: number;
  zoom: number;
}

export interface DeviceSummary {
  deviceName: string;
  model: string;
  firmwareVersion: string;
  encoderVersion: string;
  serialNumber: string;
  macAddress: string;
}

export interface SessionInfo {
  authenticated: boolean;
  /** True when the server serves synthetic camera data (no real camera). */
  demo?: boolean;
  camera: { baseUrl: string; channel: number };
  focusEnabled: boolean;
  maxContinuousMoveMs: number;
}

export type StreamChannel = 101 | 102 | 103;

export const STREAM_LABEL: Record<StreamChannel, { name: string; size: string; note: string }> = {
  102: { name: "Hemat", size: "352×288", note: "±13 fps · ~200 KB/detik" },
  103: { name: "Sedang", size: "1280×720", note: "±5 fps · ~550 KB/detik" },
  101: { name: "Tajam", size: "1920×1080", note: "snapshot ±1 fps · resolusi penuh" }
};

export interface Capture {
  id: string;
  url: string;
  name: string;
  bytes: number;
  at: number;
  channel: StreamChannel;
}
