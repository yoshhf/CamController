"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/client/api";
import { usePersistedState } from "@/lib/client/hooks";
import { STREAM_LABEL, type Capture, type SessionInfo, type StreamChannel } from "@/lib/client/types";
import type { ToastKind } from "@/components/ui/Toasts";

interface PreviewPanelProps {
  session: SessionInfo;
  onErr: (err: unknown, what: string) => void;
  push: (text: string, kind?: ToastKind) => void;
}

const MAX_CAPTURES = 8;
/** Delays before each automatic live-stream retry. */
const RETRY_DELAYS = [1000, 2500, 4500];

function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(
    d.getMinutes()
  )}${p(d.getSeconds())}`;
}

export function PreviewPanel({ session, onErr, push }: PreviewPanelProps) {
  const [quality, setQuality, qualityReady] = usePersistedState<StreamChannel>(
    "ptz.preview.quality",
    103
  );
  const [mode, setMode] = useState<"live" | "snapshot">("live");
  const [streamKey, setStreamKey] = useState(1);
  const [streamOk, setStreamOk] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [snapTick, setSnapTick] = useState(0);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [busy, setBusy] = useState(false);
  const [clock, setClock] = useState(() => new Date());

  const boxRef = useRef<HTMLDivElement>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempts = useRef(0);
  const capturesRef = useRef<Capture[]>([]);
  capturesRef.current = captures;

  /* Pause when the tab is hidden or the panel is scrolled out of view. */
  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => setVisible(entries[0]?.isIntersecting ?? true), {
      threshold: 0.01
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* Recycle the long-lived camera connection before the server cap. */
  useEffect(() => {
    if (mode !== "live" || quality === 101) return;
    const t = window.setInterval(() => setStreamKey((k) => k + 1), 4 * 60 * 1000);
    return () => window.clearInterval(t);
  }, [mode, quality]);

  /* Snapshot cadence (only while visible and not on a live stream). */
  useEffect(() => {
    if (paused || !visible) return;
    if (mode === "live" && quality !== 101) return;
    const period = quality === 102 ? 400 : 1000;
    const t = window.setInterval(() => setSnapTick((n) => n + 1), period);
    return () => window.clearInterval(t);
  }, [mode, paused, visible, quality]);

  useEffect(() => {
    const t = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  /* Revoke preview URLs when leaving the page. */
  useEffect(
    () => () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
      for (const c of capturesRef.current) URL.revokeObjectURL(c.url);
    },
    []
  );

  const capture = useCallback(async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/camera/snapshot?ch=101&t=${Date.now()}`, { cache: "no-store" });
      if (res.status === 401) throw new ApiError("Sesi berakhir. Silakan masuk lagi.", 401);
      if (!res.ok) throw new Error(`Gagal mengambil foto (HTTP ${res.status}).`);

      const blob = await res.blob();
      const name = `ptz-${stamp()}.jpg`;
      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();

      setCaptures((prev) => {
        const next: Capture[] = [
          { id: `${name}-${Date.now()}`, url, name, bytes: blob.size, at: Date.now(), channel: 101 as StreamChannel },
          ...prev
        ].slice(0, MAX_CAPTURES);
        // Release the URLs that fell out of the list.
        for (const dropped of prev.slice(MAX_CAPTURES - 1)) URL.revokeObjectURL(dropped.url);
        return next;
      });

      push(`Foto full HD terunduh: ${name} (${Math.round(blob.size / 1024)} KB)`, "ok");
    } catch (err) {
      onErr(err, "ambil foto");
    } finally {
      setBusy(false);
    }
  }, [onErr, push]);

  /* F2 takes a photo on desktop. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "F2") return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      e.preventDefault();
      void capture();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [capture]);

  /** Switch back to live after `delay`; a still is shown in the meantime. */
  const scheduleLive = (delay: number) => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
    retryTimer.current = setTimeout(() => {
      setMode("live");
      setStreamOk(false);
      setStreamKey((k) => k + 1);
    }, delay);
  };

  const pickQuality = (q: StreamChannel) => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
    attempts.current = 0;
    setQuality(q);
    setStreamOk(false);
    // Show a still first: the camera releases its single preview slot with a
    // short delay after the previous <img> is torn down.
    setMode("snapshot");
    setSnapTick((n) => n + 1);
    // Channel 101 only offers 352×288 over MJPEG on this camera, so "Tajam"
    // stays on full-resolution snapshots instead of pretending to be live.
    if (q !== 101) scheduleLive(2500);
  };

  const retryLive = () => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
    attempts.current = 0;
    setMode("live");
    setStreamOk(false);
    setStreamKey((k) => k + 1);
  };

  const goFullscreen = () => {
    const el = boxRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => {});
  };

  const snapshotOnly = quality === 101;
  const wantLive = mode === "live" && !snapshotOnly;
  const live = qualityReady && wantLive && visible && !paused;
  const src = live
    ? `/api/camera/stream?ch=${quality}&k=${streamKey}`
    : `/api/camera/snapshot?ch=${quality}&t=${snapTick}`;

  return (
    <>
      <div className="video" ref={boxRef}>
        {/* MJPEG is rendered natively by the browser; snapshots reuse the same element. */}
        <img
          key={`${mode}-${quality}-${live ? streamKey : snapTick}`}
          src={src}
          alt="Pratinjau kamera"
          onLoad={() => {
            setStreamOk(true);
            if (wantLive) attempts.current = 0;
          }}
          onError={() => {
            if (!wantLive) return;
            setStreamOk(false);
            if (attempts.current < RETRY_DELAYS.length) {
              // Camera busy (one preview at a time): show a still and retry
              // with backoff while the previous connection is released.
              const delay = RETRY_DELAYS[attempts.current++];
              setMode("snapshot");
              setSnapTick((n) => n + 1);
              scheduleLive(delay);
              return;
            }
            setMode("snapshot");
            push("Stream live gagal — beralih ke snapshot.", "err");
          }}
        />
        <div className="badge">
          <span className={`dot ${streamOk ? "on" : ""}`} />
          {wantLive ? "LIVE" : "SNAPSHOT"} · {STREAM_LABEL[quality].size} · ch {session.camera.channel}
        </div>
        <div className="badge right">{clock.toLocaleTimeString("id-ID")}</div>
        {paused && <div className="video-note">Dijeda (tab tidak aktif)</div>}
      </div>

      <div className="row wrap">
        <div className="seg" role="group" aria-label="Kualitas pratinjau">
          {([102, 103, 101] as StreamChannel[]).map((ch) => (
            <button
              key={ch}
              type="button"
              className={`seg-item ${Number(quality) === Number(ch) ? "active" : ""}`}
              onClick={() => pickQuality(ch)}
              title={STREAM_LABEL[ch].note}
            >
              {STREAM_LABEL[ch].name}
              <small>{STREAM_LABEL[ch].size}</small>
            </button>
          ))}
        </div>
        {snapshotOnly ? (
          <span className="hint">Tajam = snapshot 1920×1080 (±1 fps)</span>
        ) : (
          <button type="button" onClick={retryLive} className={wantLive ? "" : "ghost"}>
            {wantLive ? "Live" : "Coba live lagi"}
          </button>
        )}
        <button type="button" className="ghost" onClick={goFullscreen}>
          Layar penuh
        </button>
        <div className="spacer" />
        <button type="button" className="primary" onClick={capture} disabled={busy}>
          {busy ? "Mengambil…" : "Ambil foto Full HD"}
        </button>
      </div>
      <div className="hint">
        {STREAM_LABEL[quality].note}. Foto selalu diambil dari stream 101 (1920×1080) dan
        langsung terunduh. Shortcut: <kbd>F2</kbd>.
      </div>

      <div className="capture-head">
        <h3>Galeri sesi</h3>
        <span className="hint">{captures.length}/{MAX_CAPTURES} foto</span>
      </div>
      {captures.length === 0 ? (
        <div className="empty">Belum ada foto. Tekan “Ambil foto Full HD”.</div>
      ) : (
        <div className="gallery">
          {captures.map((c) => (
            <a
              key={c.id}
              className="thumb"
              href={c.url}
              download={c.name}
              title={`${c.name} · ${Math.round(c.bytes / 1024)} KB`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.url} alt={c.name} />
              <span>{Math.round(c.bytes / 1024)} KB</span>
            </a>
          ))}
        </div>
      )}
    </>
  );
}
