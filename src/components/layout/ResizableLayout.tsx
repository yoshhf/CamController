"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Panel } from "./Panel";
import { useMediaQuery, usePersistedState } from "@/lib/client/hooks";
import {
  clampHeight,
  defaultLayout,
  LAYOUT_PRESETS,
  loadLayout,
  PANEL_META,
  saveLayout,
  type LayoutState,
  type PanelId
} from "@/lib/client/layout";
import type { StreamChannel } from "@/lib/client/types";

interface ResizableLayoutProps {
  panels: { id: PanelId; node: React.ReactNode }[];
}

/**
 * Two-section layout:
 * - Top: Full camera view like YouTube (no navbar, no text, fixed 16:9)
 * - Bottom: Split into PTZ control and Preset tabs, with tab navigation at very bottom (no gap)
 */
export function ResizableLayout({ panels }: ResizableLayoutProps) {
  const isDesktop = useMediaQuery("(min-width: 900px)");
  const [layout, setLayout] = useState<LayoutState>(defaultLayout);
  const [hydrated, setHydrated] = useState(false);
  const [collapsed, setCollapsed] = usePersistedState<Record<string, boolean>>("ptz.collapsed.v1", {});
  const [dragging, setDragging] = useState<PanelId | null>(null);
  const [dropTarget, setDropTarget] = useState<PanelId | null>(null);
  const [resizing, setResizing] = useState<PanelId | null>(null);
  const [presetView, setPresetView] = useState<"default" | "streamdeck">("default");

  // Preview quality and stream key - use persisted state defaults
  const [quality, setQuality] = usePersistedState<StreamChannel>("ptz.preview.quality", 103);
  const [mode, setMode] = useState<"live" | "snapshot">("live");
  const [streamKey, setStreamKey] = useState(1);
  const [visible, setVisible] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    id: PanelId;
    rects: {
      id: PanelId;
      cx: number;
      cy: number;
      left: number;
      right: number;
      top: number;
      bottom: number;
    }[];
    self: { left: number; right: number; top: number; bottom: number };
    x: number;
    y: number;
    target: PanelId | null;
  } | null>(null);
  const resizeRef = useRef<{
    id: PanelId;
    startY: number;
    startX: number;
    startH: number;
    startSpan: 1 | 2;
    corner: boolean;
  } | null>(null);

  // Load saved layout after mount (SSR-safe), then persist changes.
  useEffect(() => {
    setLayout(loadLayout());
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (hydrated) saveLayout(layout);
  }, [layout, hydrated]);

  const itemOf = (id: PanelId) => layout.items.find((i) => i.id === id);

  /* ---------------- reorder ---------------- */

  const onDragStart = useCallback(
    (e: React.PointerEvent, id: PanelId) => {
      if (layout.locked) return;
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      const els = Array.from(
        containerRef.current?.querySelectorAll<HTMLElement>("[data-panel-id]") ?? []
      );
      const rects = els.map((el) => {
        const r = el.getBoundingClientRect();
        return {
          id: el.dataset.panelId as PanelId,
          cx: r.left + r.width / 2,
          cy: r.top + r.height / 2,
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom
        };
      });
      const own = rects.find((r) => r.id === id);
      if (!own) return;
      dragRef.current = {
        id,
        rects,
        self: { left: own.left, right: own.right, top: own.top, bottom: own.bottom },
        x: e.clientX,
        y: e.clientY,
        target: null
      };
      setDragging(id);
      setDropTarget(null);
    },
    [layout.locked]
  );

  const onDragMove = useCallback((e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    const target = pickDropTarget(drag.rects, drag.id, drag.self, drag.x, drag.y);
    drag.target = target;
    setDropTarget((prev) => (prev === target ? prev : target));
  }, []);

  const onDragEnd = useCallback(() => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragging(null);
    setDropTarget(null);
    if (!drag?.target) return;

    // Reorder once, on release.
    const target = drag.target;
    setLayout((prev) => {
      const from = prev.items.findIndex((i) => i.id === drag.id);
      const to = prev.items.findIndex((i) => i.id === target);
      if (from < 0 || to < 0 || from === to) return prev;
      const items = [...prev.items];
      const [moved] = items.splice(from, 1);
      items.splice(to, 0, moved);
      return { ...prev, items };
    });
  }, []);

  /* ---------------- resize ---------------- */

  const onResizeStart = useCallback(
    (e: React.PointerEvent, id: PanelId, corner: boolean) => {
      if (layout.locked) return;
      e.preventDefault();
      e.stopPropagation();
      const el = (e.currentTarget as HTMLElement).closest("[data-panel-id]") as HTMLElement | null;
      if (!el) return;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      resizeRef.current = {
        id,
        startY: e.clientY,
        startX: e.clientX,
        startH: el.getBoundingClientRect().height,
        startSpan: itemOf(id)?.span ?? 1,
        corner
      };
      setResizing(id);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout.locked, layout.items]
  );

  const onResizeMove = useCallback(
    (e: React.PointerEvent) => {
      const r = resizeRef.current;
      if (!r) return;
      const dy = e.clientY - r.startY;
      const dx = e.clientX - r.startX;
      const height = clampHeight(r.id, r.startH + dy);
      let span = r.startSpan;
      if (r.corner && isDesktop) {
        if (dx > 70) span = 2;
        else if (dx < -70) span = 1;
      }
      setLayout((prev) => ({
        ...prev,
        items: prev.items.map((i) => (i.id === r.id ? { ...i, height, span } : i))
      }));
    },
    [isDesktop]
  );

  const onResizeEnd = useCallback(() => {
    resizeRef.current = null;
    setResizing(null);
  }, []);

  /* ---------------- keyboard ---------------- */

  const onGripKeyDown = useCallback(
    (e: React.KeyboardEvent, id: PanelId) => {
      if (layout.locked) return;
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      e.preventDefault();
      const dir = e.key === "ArrowUp" ? -1 : 1;
      if (e.shiftKey) {
        setLayout((prev) => ({
          ...prev,
          items: prev.items.map((i) =>
            i.id === id
              ? { ...i, height: clampHeight(id, (i.height ?? 420) + dir * 24) }
              : i
          )
        }));
        return;
      }
      setLayout((prev) => {
        const from = prev.items.findIndex((i) => i.id === id);
        const to = Math.max(0, Math.min(prev.items.length - 1, from + dir));
        if (from === to) return prev;
        const items = [...prev.items];
        const [moved] = items.splice(from, 1);
        items.splice(to, 0, moved);
        return { ...prev, items };
      });
    },
    [layout.locked]
  );

  /* ------------- ------------- */

  const togglePresetView = () => setPresetView((v) => (v === "default" ? "streamdeck" : "default"));

  /* ---------------- render ---------------- */

  const toggleCollapse = (id: PanelId) => setCollapsed({ ...collapsed, [id]: !collapsed[id] });

  const toggleSpan = (id: PanelId) =>
    setLayout((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.id === id ? { ...i, span: i.span === 2 ? 1 : 2 } : i))
    }));

  /* Helper function for drop target */
  function pickDropTarget(
    rects: {
      id: PanelId;
      cx: number;
      cy: number;
      left: number;
      right: number;
      top: number;
      bottom: number;
    }[],
    id: PanelId,
    self: { left: number; right: number; top: number; bottom: number },
    x: number,
    y: number
  ): PanelId | null {
    // Still over the panel being dragged: no target yet.
    if (x >= self.left && x <= self.right && y >= self.top && y <= self.bottom) return null;

    let best: PanelId | null = null;
    let bestDist = Infinity;
    for (const r of rects) {
      if (r.id === id) continue;
      const dx = Math.max(r.left - x, 0, x - r.right);
      const dy = Math.max(r.top - y, 0, y - r.bottom);
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        best = r.id;
      }
    }
    return best;
  }

  return (
    <div className="layout-container">
      {/* ============ TOP SECTION: Full camera view like YouTube ============ */}
      <div className="layout-top">
        {/* Top settings button - logo only, no outline */}
        <button
          className="icon-btn settings-btn"
          onClick={() => {
            // Open resolution dialog
            const dialog = document.createElement("div");
            dialog.className = "dialog-backdrop";
            dialog.innerHTML = `
              <div class="dialog">
                <h2>Pilih Resolusi Pratinjau</h2>
                <p>Pilih resolusi yang akan ditampilkan di bagian atas.</p>
                <div class="row">
                  <label class="radio">
                    <input type="radio" name="resolution" value="103" checked />
                    <span>Sedang (1280×720)</span>
                  </label>
                  <label class="radio">
                    <input type="radio" name="resolution" value="102" />
                    <span>Hemat (352×288)</span>
                  </label>
                  <label class="radio">
                    <input type="radio" name="resolution" value="101" />
                    <span>Tajam (1920×1080, snapshot)</span>
                  </label>
                </div>
                <div class="row tight">
                  <button type="button" className="primary" style="width:100%;">
                    Terapkan
                  </button>
                </div>
              </div>
            `;
            document.body.appendChild(dialog);
            // Close on outside click
            setTimeout(() => {
              dialog.addEventListener("click", (e) => {
                if (e.target === dialog) {
                  dialog.remove();
                }
              });
            }, 100);
          }}
          title="Atur resolusi"
        >
          ⚙️
        </button>

        {/* Top camera video - full like YouTube without navbar/text */}
        <div className="layout-video-wrapper">
          <div className="video">
            <img
              key="preview-video"
              src={`/api/camera/stream?ch=${quality}&k=${streamKey}`}
              alt="Pratinjau kamera"
              style={{ display: "block" }}
            />
          </div>
        </div>
      </div>

      {/* ============ BOTTOM SECTION ============ */}
      <div className="layout-bottom">
        {/* ============ Bottom tab navigation (at very top of bottom, no gap) ============ */}
        <div className="layout-bottom-tabs">
          <button
            className={`layout-bottom-tab ${presetView === "default" ? "active" : ""}`}
            onClick={() => setPresetView("default")}
          >
            Kontrol PTZ
          </button>
          <button
            className={`layout-bottom-tab ${presetView === "streamdeck" ? "active" : ""}`}
            onClick={() => setPresetView("streamdeck")}
          >
            Preset
          </button>
        </div>

        {/* ============ Bottom content area ============ */}
        <div className="layout-bottom-content">
          {/* PTZ Control Section */}
          {presetView === "default" && (
            <div>
              <div className="row tight">
                <button className="pad-btn pad-btn.center">↑</button>
                <button className="pad-btn pad-btn.center">←</button>
                <button className="pad-btn pad-btn.center">↓</button>
                <button className="pad-btn pad-btn.center">→</button>
                <button className="pad-btn stop">STOP</button>
              </div>
              <div className="row tight">
                <button className="ghost">Home</button>
                <button className="primary">Preset</button>
              </div>
            </div>
          )}

          {/* Stream Deck preset view */}
          {presetView === "streamdeck" && (
            <div className="preset-view-streamdeck">
              {layout.items
                .filter((i) => i.id === "presets")
                .map((_, idx) => (
                  <div
                    key={idx}
                    className="preset-streamdeck"
                    style={{ gridColumn: "1 / span 1" }}
                  >
                    <div className="title">Preset {idx + 1}</div>
                    <div className="actions">
                      <button onClick={() => {/* goto preset */}}>Goto</button>
                      <button onClick={() => {/* delete */}}>Hapus</button>
                      <button onClick={() => {/* edit */}}>Edit</button>
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* Default preset view (hide movement buttons) */}
          {presetView === "default" && (
            <div className="preset-view-default">
              {layout.items
                .filter((i) => i.id === "presets")
                .map((_, idx) => (
                  <div
                    key={idx}
                    className="preset"
                    style={{ minWidth: 0 }}
                  >
                    <div className="name">Preset {idx + 1}</div>
                    <div className="meta">Preset number {idx + 1}</div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
