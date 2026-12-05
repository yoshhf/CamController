"use client";

import { useRef } from "react";
import { usePersistedState } from "@/lib/client/hooks";

interface DesktopLayoutProps {
  /** Camera preview (left, top). */
  leftTop: React.ReactNode;
  /** Resolution settings / info (left, bottom). */
  leftBottom: React.ReactNode;
  /** PTZ tab content (right). */
  ptz: React.ReactNode;
  /** Preset tab content (right). */
  presets: React.ReactNode;
}

type RightTab = "ptz" | "presets";

const MIN_PCT = 34;
const MAX_PCT = 80;

/**
 * PC layout: left/right columns with a draggable divider.
 * - Left: preview on top, info/resolution on the bottom.
 * - Right: PTZ / Preset tabs with a navbar above the content.
 */
export function DesktopLayout({ leftTop, leftBottom, ptz, presets }: DesktopLayoutProps) {
  const [tab, setTab] = usePersistedState<RightTab>("ptz.pc.tab", "ptz");
  const [pct, setPct] = usePersistedState<number>("ptz.pc.split", 62);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const clamp = (n: number) => Math.min(MAX_PCT, Math.max(MIN_PCT, Math.round(n * 10) / 10));

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    dragging.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPct(clamp(((e.clientX - rect.left) / rect.width) * 100));
  };

  const endDrag = (e: React.PointerEvent) => {
    dragging.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* pointer already released */
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setPct(clamp(pct + (e.key === "ArrowLeft" ? -2 : 2)));
  };

  return (
    <div className="pc-layout" ref={containerRef}>
      <div className="pc-left" style={{ width: `${pct}%` }}>
        <div className="pc-preview">{leftTop}</div>
        <div className="pc-info">{leftBottom}</div>
      </div>

      <div
        className="pc-divider"
        role="separator"
        aria-orientation="vertical"
        aria-label="Geser untuk mengatur lebar panel"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={MIN_PCT}
        aria-valuemax={MAX_PCT}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onKeyDown={onKeyDown}
      >
        <span className="pc-divider-grip" />
      </div>

      <div className="pc-right">
        <nav className="pc-nav" role="tablist" aria-label="Panel kontrol">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "ptz"}
            className={`pc-tab ${tab === "ptz" ? "active" : ""}`}
            onClick={() => setTab("ptz")}
          >
            Kontrol PTZ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "presets"}
            className={`pc-tab ${tab === "presets" ? "active" : ""}`}
            onClick={() => setTab("presets")}
          >
            Preset
          </button>
        </nav>

        <div className="pc-content" role="tabpanel" aria-label={tab === "ptz" ? "Kontrol PTZ" : "Preset"}>
          {tab === "ptz" ? ptz : presets}
        </div>
      </div>
    </div>
  );
}
