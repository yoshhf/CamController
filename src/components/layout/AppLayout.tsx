"use client";

import { usePersistedState } from "@/lib/client/hooks";

interface AppLayoutProps {
  /** Full-bleed camera view pinned to the top. */
  stage: React.ReactNode;
  /** PTZ control tab content. */
  ptz: React.ReactNode;
  /** Preset tab content. */
  presets: React.ReactNode;
}

type DockTab = "ptz" | "presets";

/**
 * Two-section layout:
 * - Top: full camera view (YouTube-like, no navbar, no text, fixed height).
 * - Bottom: PTZ / Preset panel with its tab navigation pinned to the very
 *   bottom edge, with no gaps.
 */
export function AppLayout({ stage, ptz, presets }: AppLayoutProps) {
  const [tab, setTab] = usePersistedState<DockTab>("ptz.dock.tab", "ptz");

  return (
    <div className="app">
      <section className="stage" aria-label="Pratinjau kamera">
        {stage}
      </section>

      <section className="dock">
        <div className="dock-content" role="tabpanel" aria-label={tab === "ptz" ? "Kontrol PTZ" : "Preset"}>
          {tab === "ptz" ? ptz : presets}
        </div>

        <nav className="dock-nav" role="tablist" aria-label="Panel kontrol">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "ptz"}
            className={`dock-tab ${tab === "ptz" ? "active" : ""}`}
            onClick={() => setTab("ptz")}
          >
            Kontrol PTZ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "presets"}
            className={`dock-tab ${tab === "presets" ? "active" : ""}`}
            onClick={() => setTab("presets")}
          >
            Preset
          </button>
        </nav>
      </section>
    </div>
  );
}
