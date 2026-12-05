"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { STREAM_LABEL, type StreamChannel } from "@/lib/client/types";
import { Dialog } from "@/components/ui/Dialog";
import { ResolutionOptions } from "@/components/camera/ResolutionOptions";

const RETRY_MS = 2500;

interface CameraStageProps {
  quality: StreamChannel;
  onQuality: (q: StreamChannel) => void;
  /** When true the stage polls synthetic snapshots instead of a live stream. */
  demo?: boolean;
  /** Show the floating gear dialog (used on tablet/mobile). */
  showSettings?: boolean;
}

/**
 * Full-bleed camera view. Renders only the video (no navbar, no captions).
 * Resolution is controlled by the parent; the optional gear opens a dialog.
 */
export function CameraStage({ quality, onQuality, demo = false, showSettings = true }: CameraStageProps) {
  const [mode, setMode] = useState<"live" | "snapshot">("live");
  const [streamKey, setStreamKey] = useState(1);
  const [snapTick, setSnapTick] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<StreamChannel>(quality);

  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevQuality = useRef(quality);

  /* Pause the stream while the tab is hidden. */
  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  /* Recycle the long-lived camera connection before the server cap. */
  useEffect(() => {
    if (mode !== "live" || quality === 101) return;
    const t = window.setInterval(() => setStreamKey((k) => k + 1), 4 * 60 * 1000);
    return () => window.clearInterval(t);
  }, [mode, quality]);

  /* Snapshot cadence for the full-res channel (101) and while reconnecting. */
  useEffect(() => {
    if (hidden) return;
    // Demo mode always polls snapshots so the fake picture keeps ticking.
    if (mode === "live" && quality !== 101 && !demo) return;
    const period = quality === 102 ? 400 : 1000;
    const t = window.setInterval(() => setSnapTick((n) => n + 1), period);
    return () => window.clearInterval(t);
  }, [hidden, mode, quality, demo]);

  useEffect(
    () => () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
    },
    []
  );

  const scheduleLive = useCallback((delay: number) => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
    retryTimer.current = setTimeout(() => {
      setMode("live");
      setStreamKey((k) => k + 1);
    }, delay);
  }, []);

  /* When the parent changes resolution, show a still then reconnect live. */
  useEffect(() => {
    if (prevQuality.current === quality) return;
    prevQuality.current = quality;
    if (retryTimer.current) clearTimeout(retryTimer.current);
    setMode("snapshot");
    setSnapTick((n) => n + 1);
    if (quality !== 101) scheduleLive(1500);
  }, [quality, scheduleLive]);

  const wantLive = mode === "live" && quality !== 101 && !hidden && !demo;
  const src = wantLive
    ? `/api/camera/stream?ch=${quality}&k=${streamKey}`
    : `/api/camera/snapshot?ch=${quality}&t=${snapTick}`;

  return (
    <div className="stage-inner">
      {/* MJPEG is rendered natively; snapshots reuse the same element. */}
      <img
        key={`${quality}-${wantLive ? `l${streamKey}` : `s${snapTick}`}`}
        className="stage-img"
        src={src}
        alt="Pratinjau kamera"
        onError={() => {
          if (!wantLive) return;
          // Camera busy (one preview at a time): show a still and retry.
          setMode("snapshot");
          setSnapTick((n) => n + 1);
          scheduleLive(RETRY_MS);
        }}
      />

      {showSettings && (
        <button
          type="button"
          className="stage-settings"
          aria-label="Pengaturan resolusi"
          title="Resolusi"
          onClick={() => {
            setDraft(quality);
            setOpen(true);
          }}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.09A1.7 1.7 0 0 0 21 10h.09a2 2 0 1 1 0 4H21a1.7 1.7 0 0 0-1.6 1Z" />
          </svg>
        </button>
      )}

      {open && (
        <Dialog
          title="Resolusi pratinjau"
          confirmLabel="Terapkan"
          onCancel={() => setOpen(false)}
          onConfirm={() => {
            onQuality(draft);
            setOpen(false);
          }}
        >
          <ResolutionOptions value={draft} onChange={setDraft} />
        </Dialog>
      )}
    </div>
  );
}
