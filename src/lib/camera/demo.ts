import type {
  ContinuousCommand,
  DeviceInfo,
  PTZPosition,
  PTZRanges,
  Preset
} from "./types";

/**
 * Synthetic camera used when DEMO_MODE=true. State lives in module memory, so
 * moving the camera, saving or deleting presets all behave like the real thing
 * for the duration of the dev server session.
 */

const RANGES: PTZRanges = {
  panAbsolute: { min: 0, max: 3600 },
  tiltAbsolute: { min: 0, max: 900 },
  zoomAbsolute: { min: 10, max: 250 },
  panContinuous: { min: -100, max: 100 },
  tiltContinuous: { min: -100, max: 100 },
  zoomContinuous: { min: -100, max: 100 },
  maxPresets: 300,
  maxPatrols: 8,
  maxPatterns: 8
};

const DEVICE: DeviceInfo = {
  deviceName: "DS-2DE4225IW-DE (DEMO)",
  model: "DS-2DE4225IW-DE",
  serialNumber: "DEMO0000000001",
  firmwareVersion: "V5.7.1 demo",
  firmwareReleasedDate: "2025-01-01",
  encoderVersion: "V7.3 demo",
  macAddress: "00:00:00:00:00:00"
};

const SEED_PRESETS: Preset[] = [
  { id: 1, name: "Home", enabled: true, elevation: 220, azimuth: 1800, zoom: 30 },
  { id: 2, name: "Panggung", enabled: true, elevation: 260, azimuth: 1800, zoom: 45 },
  { id: 3, name: "Pulpit", enabled: true, elevation: 300, azimuth: 1760, zoom: 70 },
  { id: 4, name: "Paduan Suara", enabled: true, elevation: 250, azimuth: 1500, zoom: 55 },
  { id: 5, name: "Layar Kiri", enabled: true, elevation: 340, azimuth: 1200, zoom: 85 },
  { id: 6, name: "Layar Kanan", enabled: true, elevation: 340, azimuth: 2400, zoom: 85 },
  { id: 7, name: "Jemaat Tengah", enabled: true, elevation: 200, azimuth: 1800, zoom: 20 },
  { id: 8, name: "Pintu Masuk", enabled: true, elevation: 210, azimuth: 300, zoom: 35 },
  { id: 9, name: "Balkon", enabled: true, elevation: 520, azimuth: 1800, zoom: 40 },
  { id: 10, name: "Altar", enabled: true, elevation: 280, azimuth: 1980, zoom: 60 },
  { id: 11, name: "Wide", enabled: true, elevation: 160, azimuth: 1800, zoom: 12 },
  { id: 12, name: "Latihan", enabled: true, elevation: 240, azimuth: 2100, zoom: 50 }
];

let presets: Preset[] = SEED_PRESETS.map((p) => ({ ...p }));
let position: PTZPosition = { elevation: 220, azimuth: 1800, zoom: 30 };

/**
 * Next dev gives each route handler its own module instance, so plain module
 * variables would not be shared across endpoints. Keep demo state on
 * globalThis so move/save/delete are visible on the next GET.
 */
interface DemoState {
  presets: Preset[];
  position: PTZPosition;
}
const STATE_KEY = "__hcDemoState";
function state(): DemoState {
  const g = globalThis as unknown as Record<string, DemoState | undefined>;
  if (!g[STATE_KEY]) {
    g[STATE_KEY] = {
      presets: SEED_PRESETS.map((p) => ({ ...p })),
      position: { elevation: 220, azimuth: 1800, zoom: 30 }
    };
  }
  return g[STATE_KEY]!;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function wrapPan(n: number): number {
  return ((Math.round(n) % 3600) + 3600) % 3600;
}

function apply(next: PTZPosition): void {
  state().position = {
    elevation: clamp(Math.round(next.elevation), 0, 900),
    azimuth: wrapPan(next.azimuth),
    zoom: clamp(Math.round(next.zoom), 10, 250)
  };
}

export function demoDeviceInfo(): DeviceInfo {
  return { ...DEVICE };
}

export function demoPosition(): PTZPosition {
  return { ...state().position };
}

export function demoRanges(): PTZRanges {
  return RANGES;
}

export function demoPresets(): Preset[] {
  return state().presets.map((p) => ({ ...p }));
}

export function demoMoveContinuous(cmd: ContinuousCommand): void {
  const pos = state().position;
  apply({
    elevation: pos.elevation - cmd.tilt * 0.5,
    azimuth: pos.azimuth + cmd.pan * 0.5,
    zoom: pos.zoom + cmd.zoom * 0.3
  });
}

export function demoMoveAbsolute(p: PTZPosition): void {
  apply(p);
}

export function demoStop(): void {
  /* nothing moves in demo beyond the last delta */
}

export function demoGoToPreset(id: number): void {
  const p = state().presets.find((x) => x.id === id);
  if (p) apply({ elevation: p.elevation, azimuth: p.azimuth, zoom: p.zoom });
}

export function demoSavePreset(id: number, name: string): void {
  const pos = state().position;
  const existing = state().presets.find((p) => p.id === id);
  const next: Preset = {
    id,
    name,
    enabled: true,
    elevation: pos.elevation,
    azimuth: pos.azimuth,
    zoom: pos.zoom
  };
  if (existing) state().presets = state().presets.map((p) => (p.id === id ? next : p));
  else state().presets = [...state().presets, next].sort((a, b) => a.id - b.id);
}

export function demoDeletePreset(id: number): void {
  state().presets = state().presets.filter((p) => p.id !== id);
}

/* ------------------------------------------------------------------ */
/* Fake camera picture (SVG so no image encoder is needed)             */
/* ------------------------------------------------------------------ */

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function demoSnapshotSvg(): string {
  const now = new Date();
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0a0b0d"/>
      <stop offset="0.6" stop-color="#131519"/>
      <stop offset="1" stop-color="#0c0e11"/>
    </linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#16181b"/>
      <stop offset="1" stop-color="#07080a"/>
    </linearGradient>
    <linearGradient id="niche" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d9a05f" stop-opacity="0.02"/>
      <stop offset="0.55" stop-color="#d9a05f" stop-opacity="0.06"/>
      <stop offset="1" stop-color="#d9a05f" stop-opacity="0.13"/>
    </linearGradient>
    <radialGradient id="ambient" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#d9a05f" stop-opacity="0.07"/>
      <stop offset="1" stop-color="#d9a05f" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="pool" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#d9a05f" stop-opacity="0.24"/>
      <stop offset="1" stop-color="#d9a05f" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vignette" cx="0.5" cy="0.44" r="0.72">
      <stop offset="0.5" stop-color="#000000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000000" stop-opacity="0.55"/>
    </radialGradient>
  </defs>

  <rect width="1280" height="720" fill="url(#wall)"/>

  <!-- Arched niches along the back wall -->
  <g fill="#101216" stroke="#232830" stroke-width="2">
    <path d="M96 470V250a64 64 0 0 1 128 0v220Z"/>
    <path d="M352 470V226a76 76 0 0 1 152 0v244Z"/>
    <path d="M776 470V226a76 76 0 0 1 152 0v244Z"/>
    <path d="M1056 470V250a64 64 0 0 1 128 0v220Z"/>
  </g>
  <g fill="none" stroke="#c9a06a" stroke-opacity="0.1" stroke-width="1.5">
    <path d="M110 470V252a50 50 0 0 1 100 0v218"/>
    <path d="M366 470V228a62 62 0 0 1 124 0v242"/>
    <path d="M790 470V228a62 62 0 0 1 124 0v242"/>
    <path d="M1070 470V252a50 50 0 0 1 100 0v218"/>
  </g>

  <!-- Faint warm light held inside the arches -->
  <g fill="url(#niche)">
    <path d="M104 470V254a56 56 0 0 1 112 0v216Z"/>
    <path d="M360 470V230a68 68 0 0 1 136 0v240Z"/>
    <path d="M784 470V230a68 68 0 0 1 136 0v240Z"/>
    <path d="M1064 470V254a56 56 0 0 1 112 0v216Z"/>
  </g>

  <!-- Molding and floor -->
  <rect x="0" y="470" width="1280" height="3" fill="#1c1f24"/>
  <path d="M0 473H1280V720H0Z" fill="url(#floor)"/>

  <!-- Ambient light and floor pools -->
  <ellipse cx="640" cy="390" rx="520" ry="260" fill="url(#ambient)"/>
  <g>
    <ellipse cx="330" cy="566" rx="210" ry="52" fill="url(#pool)"/>
    <ellipse cx="640" cy="596" rx="240" ry="58" fill="url(#pool)"/>
    <ellipse cx="950" cy="566" rx="210" ry="52" fill="url(#pool)"/>
  </g>

  <!-- Stage platform and furniture -->
  <rect x="360" y="498" width="560" height="16" fill="#191c21"/>
  <rect x="360" y="514" width="560" height="8" fill="#0b0d10"/>
  <g fill="#121519" stroke="#2a3038" stroke-width="2">
    <rect x="444" y="446" width="104" height="52" rx="4"/>
    <path d="M604 498v-64l28-16h16l28 16v64Z"/>
  </g>

  <!-- Aiming reticle -->
  <g stroke="#d3a05f" stroke-opacity="0.45" stroke-width="1.5">
    <line x1="640" y1="330" x2="640" y2="390"/>
    <line x1="610" y1="360" x2="670" y2="360"/>
    <circle cx="640" cy="360" r="26" fill="none"/>
  </g>

  <rect width="1280" height="720" fill="url(#vignette)"/>

  <g font-family="ui-sans-serif, system-ui, sans-serif">
    <rect x="28" y="26" width="84" height="30" rx="6" fill="#0d0f12" fill-opacity="0.8" stroke="#d3a05f" stroke-opacity="0.6"/>
    <text x="70" y="46" fill="#e0b475" font-size="14" font-weight="600" text-anchor="middle" letter-spacing="1.5">DEMO</text>
    <text x="28" y="700" fill="#aab0ba" font-size="18" style="font-variant-numeric:tabular-nums">${time} · ${date}</text>
    <text x="1252" y="700" fill="#6f7681" font-size="15" text-anchor="end">Kamera tidak tersambung · data contoh</text>
  </g>
</svg>`;
}
