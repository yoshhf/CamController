export interface PTZPosition {
  /** Tilt, 0..900 (0.1 degree units) */
  elevation: number;
  /** Pan, 0..3600 (0.1 degree units) */
  azimuth: number;
  /** 10..250 */
  zoom: number;
}

export interface PTZRanges {
  panAbsolute: { min: number; max: number };
  tiltAbsolute: { min: number; max: number };
  zoomAbsolute: { min: number; max: number };
  panContinuous: { min: number; max: number };
  tiltContinuous: { min: number; max: number };
  zoomContinuous: { min: number; max: number };
  maxPresets: number;
  maxPatrols: number;
  maxPatterns: number;
}

export interface Preset {
  id: number;
  name: string;
  enabled: boolean;
  elevation: number;
  azimuth: number;
  zoom: number;
}

export interface DeviceInfo {
  deviceName: string;
  model: string;
  serialNumber: string;
  firmwareVersion: string;
  firmwareReleasedDate: string;
  encoderVersion: string;
  macAddress: string;
}

export type FocusCommand = "near" | "far" | "stop";

export type Direction =
  | "up"
  | "down"
  | "left"
  | "right"
  | "up-left"
  | "up-right"
  | "down-left"
  | "down-right";

export interface ContinuousCommand {
  pan: number;
  tilt: number;
  zoom: number;
}
