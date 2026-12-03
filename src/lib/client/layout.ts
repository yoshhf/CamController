"use client";

/** Panel layout that can be rearranged and resized, persisted per device. */

export type PanelId = "preview" | "ptz" | "presets";

export interface PanelItem {
  id: PanelId;
  /** 1 or 2 columns (desktop only; phones are always single column). */
  span: 1 | 2;
  /** Fixed pixel height, or null to fit content. */
  height: number | null;
}

export interface LayoutState {
  version: 1;
  items: PanelItem[];
  locked: boolean;
}

export const PANEL_META: Record<PanelId, { title: string; minHeight: number }> = {
  preview: { title: "Pratinjau", minHeight: 220 },
  ptz: { title: "Kontrol PTZ", minHeight: 200 },
  presets: { title: "Preset", minHeight: 180 }
};

const STORAGE_KEY = "ptz.layout.v1";
const MAX_HEIGHT = 1400;

export function defaultLayout(): LayoutState {
  return {
    version: 1,
    locked: false,
    items: [
      { id: "preview", span: 1, height: null },
      { id: "ptz", span: 1, height: null },
      { id: "presets", span: 2, height: null }
    ]
  };
}

export const LAYOUT_PRESETS: Record<"ringkas" | "standar" | "video" | "edit", () => LayoutState> = {
  ringkas: () => ({
    version: 1,
    locked: false,
    items: [
      { id: "preview", span: 1, height: null },
      { id: "ptz", span: 1, height: null },
      { id: "presets", span: 2, height: 320 }
    ]
  }),
  standar: () => defaultLayout(),
  video: () => ({
    version: 1,
    locked: false,
    items: [
      { id: "preview", span: 2, height: null },
      { id: "ptz", span: 1, height: null },
      { id: "presets", span: 1, height: 420 }
    ]
  }),
  edit: () => ({
    version: 1,
    locked: false,
    items: [
      { id: "preview", span: 2, height: null },
      { id: "ptz", span: 1, height: 280 },
      { id: "presets", span: 1, height: 200 }
    ]
  })
};

function sanitize(raw: unknown): LayoutState {
  const base = defaultLayout();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<LayoutState>;
  if (r.version !== 1 || !Array.isArray(r.items)) return base;

  const seen = new Set<PanelId>();
  const items: PanelItem[] = [];
  for (const item of r.items) {
    const id = item?.id;
    if (!id || !(id in PANEL_META) || seen.has(id)) continue;
    seen.add(id);
    const height =
      typeof item.height === "number" && Number.isFinite(item.height)
        ? clampHeight(id, item.height)
        : null;
    items.push({ id, span: item.span === 2 ? 2 : 1, height });
  }
  // Any panel missing from storage (e.g. after an update) is appended.
  for (const id of Object.keys(PANEL_META) as PanelId[]) {
    if (!seen.has(id)) items.push({ id, span: 1, height: null });
  }
  return { version: 1, locked: Boolean(r.locked), items };
}

export function clampHeight(id: PanelId, h: number): number {
  return Math.round(Math.min(MAX_HEIGHT, Math.max(PANEL_META[id].minHeight, h)) / 8) * 8;
}

export function loadLayout(): LayoutState {
  if (typeof window === "undefined") return defaultLayout();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : defaultLayout();
  } catch {
    return defaultLayout();
  }
}

export function saveLayout(state: LayoutState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* private mode / quota: layout just won't persist */
  }
}
