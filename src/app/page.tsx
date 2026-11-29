"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/* Shared types                                                       */
/* ------------------------------------------------------------------ */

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

export interface SessionInfo {
  authenticated: boolean;
  camera: { baseUrl: string; channel: number };
  focusEnabled: boolean;
  maxContinuousMoveMs: number;
  /** go2rtc live preview descriptor; null when not configured or not logged in. */
  stream: { src: string; mode: string; url: string } | null;
}

type Toast = { id: number; text: string; kind: "ok" | "err" | "info" };
type TabId = "ptz" | "position" | "presets";

/* ------------------------------------------------------------------ */
/* Small helpers                                                      */
/* ------------------------------------------------------------------ */

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) }
  });
  if (res.status === 401) {
    throw Object.assign(new Error("unauthorized"), { unauthorized: true });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `HTTP ${res.status}`);
  return data as T;
}

/**
 * D-pad direction -> continuous velocities.
 * Signs verified on the device: +pan = right (azimuth grows), -tilt = up
 * (elevation grows), +zoom = zoom in.
 */
function dirVector(dir: string, speed: number): { pan: number; tilt: number } {
  const pan = dir.includes("left") ? -speed : dir.includes("right") ? speed : 0;
  const tilt = dir.startsWith("up") ? -speed : dir.startsWith("down") ? speed : 0;
  return { pan, tilt };
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

export default function Page() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);

  const loadSession = useCallback(async () => {
    try {
      setSession(await api<SessionInfo>("/api/auth/session"));
    } catch {
      setSession(null);
    }
  }, []);

  useEffect(() => {
    loadSession().finally(() => setLoadingSession(false));
  }, [loadSession]);

  if (loadingSession) return <div className="login-wrap"><p>Memuat…</p></div>;
  // Re-fetch after login: the go2rtc preview descriptor is only sent once authenticated.
  if (!session?.authenticated) return <LoginCard onDone={() => void loadSession()} />;
  return <Controller session={session} onLogout={() => setSession(null)} />;
}

/* ------------------------------------------------------------------ */
/* Login                                                              */
/* ------------------------------------------------------------------ */

function LoginCard({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/login", { method: "POST", body: JSON.stringify({ password }) });
      setPassword("");
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <h1>Kontrol PTZ Kamera</h1>
        <p>Masukkan password aplikasi lokal (bukan password kamera).</p>
        {error && <div className="error">{error}</div>}
        <label className="field">
          Password aplikasi
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            autoComplete="current-password"
          />
        </label>
        <button className="primary" type="submit" disabled={busy || !password}>
          {busy ? "Memeriksa…" : "Masuk"}
        </button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Controller                                                         */
/* ------------------------------------------------------------------ */

function Controller({ session, onLogout }: { session: SessionInfo; onLogout: () => void }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>("ptz");
  const [pos, setPos] = useState<PTZPosition | null>(null);
  const [device, setDevice] = useState<{
    connected: boolean;
    device: { model: string; firmwareVersion: string; deviceName: string } | null;
    position: PTZPosition;
  } | null>(null);
  const toastId = useRef(1);
  const baseId = useId();

  const push = useCallback((text: string, kind: Toast["kind"] = "info") => {
    const id = toastId.current++;
    setToasts((t) => [...t.slice(-2), { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const handleErr = useCallback(
    (err: unknown, what: string) => {
      const unauthorized = (err as { unauthorized?: boolean })?.unauthorized;
      if (unauthorized) {
        onLogout();
        return;
      }
      push(err instanceof Error ? err.message : `Gagal: ${what}`, "err");
    },
    [onLogout, push]
  );

  // Single status polling loop shared across TopBar & VideoPanel
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const s = await api<{
          connected: boolean;
          device: { model: string; firmwareVersion: string; deviceName: string } | null;
          position: PTZPosition;
        }>("/api/camera/status");
        if (!alive) return;
        setDevice(s);
        if (s.position) setPos(s.position);
      } catch (err) {
        if (!alive) return;
        const unauthorized = (err as { unauthorized?: boolean })?.unauthorized;
        if (unauthorized) {
          onLogout();
          return;
        }
        setDevice({ connected: false, device: null, position: { elevation: 0, azimuth: 0, zoom: 0 } });
      }
    };
    tick();
    const t = setInterval(tick, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [onLogout]);

  const tabs: { id: TabId; label: string }[] = [
    { id: "ptz", label: "Kontrol PTZ" },
    { id: "position", label: "Posisi Absolut" },
    { id: "presets", label: "Preset" }
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = idx;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabs.length - 1;
    else return;

    e.preventDefault();
    const nextTab = tabs[nextIdx];
    setActiveTab(nextTab.id);
    document.getElementById(`${baseId}-tab-${nextTab.id}`)?.focus();
  };

  return (
    <div className="shell">
      <TopBar device={device} onLogout={onLogout} />

      <main className="workspace">
        <VideoPanel session={session} pos={pos} />

        <section className="panel tabs-panel" aria-label="Panel Kontrol Kamera">
          <div className="tablist" role="tablist" aria-label="Fungsi Kontrol">
            {tabs.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`${baseId}-tab-${tab.id}`}
                  className="tab-btn"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-ptz`}
            className="tabpanel"
            hidden={activeTab !== "ptz"}
          >
            <PtzControlTab session={session} onErr={handleErr} />
          </div>

          <div
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-position`}
            className="tabpanel"
            hidden={activeTab !== "position"}
          >
            <AbsolutePositionTab initialPos={pos} onErr={handleErr} push={push} />
          </div>

          <div
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-presets`}
            className="tabpanel"
            hidden={activeTab !== "presets"}
          >
            <PresetTab onErr={handleErr} push={push} />
          </div>
        </section>
      </main>

      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Top bar                                                            */
/* ------------------------------------------------------------------ */

function TopBar({
  device,
  onLogout
}: {
  device: {
    connected: boolean;
    device: { model: string; firmwareVersion: string; deviceName: string } | null;
  } | null;
  onLogout: () => void;
}) {
  return (
    <header className="topbar">
      <div className="topbar-info">
        <div className="title">Kontrol PTZ</div>
        <div className="sub">
          {device?.device
            ? `${device.device.deviceName} · ${device.device.model} · fw ${device.device.firmwareVersion}`
            : "Kamera Hikvision di LAN"}
        </div>
      </div>
      <div className="spacer" />
      <div className="topbar-status">
        <span className={`dot ${device?.connected ? "on" : device === null ? "" : "off"}`} />
        {device === null ? "Memeriksa…" : device.connected ? "Terhubung" : "Terputus"}
      </div>
      <button type="button" className="ghost" onClick={onLogout}>Keluar</button>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Video panel                                                        */
/* ------------------------------------------------------------------ */

function VideoPanel({
  session,
  pos
}: {
  session: SessionInfo;
  pos: PTZPosition | null;
}) {
  const hasLive = Boolean(session.stream);
  const [liveKey, setLiveKey] = useState(0);
  const [snapKey, setSnapKey] = useState(() => Date.now());
  const [liveError, setLiveError] = useState(false);

  const boxRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  /**
   * go2rtc's player letterboxes the video (object-fit: contain), so an
   * iframe exactly the size of this box shows black bars. Size the iframe
   * to "cover" the box at the stream aspect ratio instead; the box clips
   * the overflow, so the picture fills the wrapper edge to edge.
   */
  useEffect(() => {
    if (!hasLive) return;
    const box = boxRef.current;
    const frame = frameRef.current;
    if (!box || !frame) return;

    const RATIO = 16 / 9; // camera stream is 1920x1080
    const fit = () => {
      const { width, height } = box.getBoundingClientRect();
      if (!width || !height) return;
      const w = Math.ceil(Math.max(width, height * RATIO));
      frame.style.width = `${w}px`;
      frame.style.height = `${Math.ceil(w / RATIO)}px`;
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [hasLive, liveKey]);

  return (
    <section className="panel video-panel">
      <div className="video-head">
        <h2>Pratinjau Kamera</h2>
        <span className="video-tag">
          <span className={`dot ${hasLive ? (liveError ? "off" : "on") : ""}`} />
          {hasLive ? (liveError ? "Live gagal" : "LIVE") : "Snapshot"}
        </span>
      </div>

      <div className="video" ref={boxRef}>
        {hasLive ? (
          <iframe
            key={liveKey}
            ref={frameRef}
            className="video-frame"
            src={session.stream?.url}
            title="Live kamera"
            allow="autoplay; fullscreen"
            allowFullScreen
            onError={() => setLiveError(true)}
          />
        ) : (
          /* Snapshot via server proxy; no camera credentials ever reach the browser. */
          <img
            src={`/api/camera/snapshot?t=${snapKey}`}
            alt="Snapshot kamera"
            onError={(e) => {
              (e.target as HTMLImageElement).style.opacity = "0.2";
            }}
            onLoad={(e) => {
              (e.target as HTMLImageElement).style.opacity = "1";
            }}
          />
        )}

        <div className="badge">
          CH {session.camera.channel} · 101{hasLive ? " · LIVE" : ""}
        </div>

        {hasLive && liveError && (
          <div className="video-overlay">
            <span>Live gagal dimuat.</span>
            <button
              type="button"
              onClick={() => {
                setLiveError(false);
                setLiveKey((k) => k + 1);
              }}
            >
              Sambung ulang
            </button>
          </div>
        )}

        {!hasLive && (
          <button
            type="button"
            className="video-refresh"
            onClick={() => setSnapKey(Date.now())}
          >
            Ambil ulang
          </button>
        )}
      </div>

      <div className="readout">
        <div>
          <span className="k">Pan</span>
          <span className="v">{pos ? pos.azimuth : "—"}</span>
        </div>
        <div>
          <span className="k">Tilt</span>
          <span className="v">{pos ? pos.elevation : "—"}</span>
        </div>
        <div>
          <span className="k">Zoom</span>
          <span className="v">{pos ? pos.zoom : "—"}</span>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Tab 1: PTZ Control (D-pad + Zoom hold + Speed)                     */
/* ------------------------------------------------------------------ */

function PtzControlTab({
  session,
  onErr
}: {
  session: SessionInfo;
  onErr: (err: unknown, what: string) => void;
}) {
  const [speed, setSpeed] = useState(20);
  const [zoomSpeed, setZoomSpeed] = useState(20);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [busyStop, setBusyStop] = useState(false);
  const [stopFailed, setStopFailed] = useState(false);

  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activePointer = useRef<{ key: string; pointerId: number } | null>(null);

  const sendMove = useCallback(
    async (body: { pan: number; tilt: number; zoom: number }) => {
      try {
        await api("/api/camera/ptz/move", { method: "POST", body: JSON.stringify(body) });
      } catch (err) {
        onErr(err, "move");
      }
    },
    [onErr]
  );

  const stop = useCallback(async () => {
    if (stopTimer.current) {
      clearTimeout(stopTimer.current);
      stopTimer.current = null;
    }
    activePointer.current = null;
    setActiveKey(null);
    setBusyStop(true);
    try {
      await api("/api/camera/ptz/stop", { method: "POST", body: "{}" });
      setStopFailed(false);
    } catch (err) {
      setStopFailed(true);
      onErr(err, "stop");
    } finally {
      setBusyStop(false);
    }
  }, [onErr]);

  const startHold = useCallback(
    (key: string, body: { pan: number; tilt: number; zoom: number }) => {
      setActiveKey(key);
      void sendMove(body);
      if (stopTimer.current) clearTimeout(stopTimer.current);
      stopTimer.current = setTimeout(
        () => {
          void stop();
        },
        Math.min(session.maxContinuousMoveMs, 5000)
      );
    },
    [sendMove, session.maxContinuousMoveMs, stop]
  );

  const endHold = useCallback(
    (pointerId?: number) => {
      // Avoid duplicate stop calls when both pointerup and lostpointercapture fire.
      if (pointerId !== undefined && activePointer.current?.pointerId !== pointerId) return;
      if (!activePointer.current && pointerId !== undefined) return;
      activePointer.current = null;
      setActiveKey(null);
      void stop();
    },
    [stop]
  );

  useEffect(() => {
    const onBlur = () => void stop();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void stop();
    };
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [stop]);

  useEffect(() => {
    const onUnload = () => {
      navigator.sendBeacon?.("/api/camera/ptz/stop", new Blob(["{}"], { type: "application/json" }));
    };
    window.addEventListener("pagehide", onUnload);
    return () => {
      window.removeEventListener("pagehide", onUnload);
      if (stopTimer.current) {
        clearTimeout(stopTimer.current);
        stopTimer.current = null;
        fetch("/api/camera/ptz/stop", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
          keepalive: true
        }).catch(() => {});
      }
    };
  }, []);

  const holdProps = (key: string, body: { pan: number; tilt: number; zoom: number }) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
      activePointer.current = { key, pointerId: e.pointerId };
      startHold(key, body);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      endHold(e.pointerId);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      endHold(e.pointerId);
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLButtonElement>) => {
      endHold(e.pointerId);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if ((e.key === " " || e.key === "Enter") && !e.repeat) {
        e.preventDefault();
        startHold(key, body);
      }
    },
    onKeyUp: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        void stop();
      }
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault()
  });

  const padBtn = (dir: string, label: string) => {
    const v = dirVector(dir, speed);
    return (
      <button
        type="button"
        aria-label={dir}
        className={`hold-btn${activeKey === dir ? " is-active" : ""}`}
        {...holdProps(dir, { pan: v.pan, tilt: v.tilt, zoom: 0 })}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="tabpanel-inner ptz-tab">
      {stopFailed && (
        <div className="error">
          Stop belum terkonfirmasi oleh kamera. Tekan STOP lagi sampai berhasil.
        </div>
      )}

      <div className="pad-wrap">
        <div className="pad">
          {padBtn("up-left", "↖")}
          {padBtn("up", "↑")}
          {padBtn("up-right", "↗")}
          {padBtn("left", "←")}
          <button
            type="button"
            className="center stop"
            onClick={() => void stop()}
            disabled={busyStop}
            aria-label="stop"
          >
            STOP
          </button>
          {padBtn("right", "→")}
          {padBtn("down-left", "↙")}
          {padBtn("down", "↓")}
          {padBtn("down-right", "↘")}
        </div>
      </div>

      <div className="zoom-row">
        <button
          type="button"
          className={`hold-btn${activeKey === "zoom-in" ? " is-active" : ""}`}
          {...holdProps("zoom-in", { pan: 0, tilt: 0, zoom: zoomSpeed })}
        >
          Zoom +
        </button>
        <button
          type="button"
          className={`hold-btn${activeKey === "zoom-out" ? " is-active" : ""}`}
          {...holdProps("zoom-out", { pan: 0, tilt: 0, zoom: -zoomSpeed })}
        >
          Zoom −
        </button>
      </div>

      <div className="sliders">
        <label className="field">
          <span>Pan/Tilt: <strong>{speed}</strong></span>
          <input
            type="range"
            min={5}
            max={100}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          />
        </label>

        <label className="field">
          <span>Zoom: <strong>{zoomSpeed}</strong></span>
          <input
            type="range"
            min={5}
            max={100}
            value={zoomSpeed}
            onChange={(e) => setZoomSpeed(Number(e.target.value))}
          />
        </label>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tab 2: Absolute Position                                           */
/* ------------------------------------------------------------------ */

function AbsolutePositionTab({
  initialPos,
  onErr,
  push
}: {
  initialPos: PTZPosition | null;
  onErr: (err: unknown, what: string) => void;
  push: (text: string, kind?: Toast["kind"]) => void;
}) {
  const [absPos, setAbsPos] = useState({ elevation: 100, azimuth: 1800, zoom: 20 });
  const seeded = useRef(false);

  useEffect(() => {
    if (!seeded.current && initialPos) {
      setAbsPos(initialPos);
      seeded.current = true;
    }
  }, [initialPos]);

  async function gotoAbsolute(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/api/camera/ptz/absolute", { method: "POST", body: JSON.stringify(absPos) });
      push("Bergerak ke posisi absolut…", "ok");
    } catch (err) {
      onErr(err, "absolute");
    }
  }

  async function gotoHome() {
    try {
      await api("/api/camera/presets/goto", { method: "POST", body: JSON.stringify({ id: 1 }) });
      push("Kembali ke preset 1", "ok");
    } catch (err) {
      onErr(err, "preset");
    }
  }

  function syncCurrent() {
    if (initialPos) {
      setAbsPos(initialPos);
      push("Disinkronkan dengan posisi kamera saat ini.", "info");
    }
  }

  return (
    <form className="tabpanel-inner" onSubmit={gotoAbsolute}>
      <h2>Target Posisi Absolut</h2>

      <label className="field">
        Pan / Azimuth (0–3600)
        <input
          type="number"
          min={0}
          max={3600}
          value={absPos.azimuth}
          onChange={(e) => setAbsPos({ ...absPos, azimuth: Number(e.target.value) })}
        />
      </label>

      <label className="field">
        Tilt / Elevation (0–900)
        <input
          type="number"
          min={0}
          max={900}
          value={absPos.elevation}
          onChange={(e) => setAbsPos({ ...absPos, elevation: Number(e.target.value) })}
        />
      </label>

      <label className="field">
        Zoom (10–250)
        <input
          type="number"
          min={10}
          max={250}
          value={absPos.zoom}
          onChange={(e) => setAbsPos({ ...absPos, zoom: Number(e.target.value) })}
        />
      </label>

      <div className="row">
        <button type="submit" className="primary grow">Pergi ke posisi</button>
        <button type="button" onClick={syncCurrent} disabled={!initialPos}>Ambil posisi</button>
      </div>

      <button type="button" onClick={gotoHome}>Home (Preset 1)</button>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Tab 3: Presets                                                     */
/* ------------------------------------------------------------------ */

function PresetTab({
  onErr,
  push
}: {
  onErr: (err: unknown, what: string) => void;
  push: (text: string, kind?: Toast["kind"]) => void;
}) {
  const [presets, setPresets] = useState<Preset[] | null>(null);
  const [mode, setMode] = useState<"run" | "edit">("run");
  const [activeId, setActiveId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [saveId, setSaveId] = useState("");
  const [saveName, setSaveName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<Preset | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<{ presets: Preset[] }>("/api/camera/presets");
      setPresets(d.presets);
    } catch (err) {
      onErr(err, "presets");
    }
  }, [onErr]);

  useEffect(() => {
    load();
  }, [load]);

  async function goto(p: Preset) {
    setBusyId(p.id);
    try {
      await api("/api/camera/presets/goto", { method: "POST", body: JSON.stringify({ id: p.id }) });
      setActiveId(p.id);
      push(`Menuju preset: ${p.name || p.id}`, "ok");
    } catch (err) {
      onErr(err, "goto preset");
    } finally {
      setBusyId(null);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const id = Number(saveId);
    if (!id || !saveName.trim()) return;
    try {
      await api("/api/camera/presets/save", {
        method: "POST",
        body: JSON.stringify({ id, name: saveName.trim() })
      });
      push(`Preset ${id} disimpan di posisi kamera saat ini.`, "ok");
      setSaveId("");
      setSaveName("");
      load();
    } catch (err) {
      onErr(err, "simpan preset");
    }
  }

  async function doDelete(p: Preset) {
    try {
      await api("/api/camera/presets/delete", { method: "POST", body: JSON.stringify({ id: p.id }) });
      push(`Preset ${p.id} (${p.name}) dihapus.`, "ok");
      if (activeId === p.id) setActiveId(null);
      setConfirmDelete(null);
      load();
    } catch (err) {
      onErr(err, "hapus preset");
    }
  }

  return (
    <div className="tabpanel-inner presets-tab">
      <div className="preset-modebar">
        <div className="segmented" role="group" aria-label="Mode preset">
          <button
            type="button"
            className={mode === "run" ? "is-on" : ""}
            aria-pressed={mode === "run"}
            onClick={() => setMode("run")}
          >
            Jalankan
          </button>
          <button
            type="button"
            className={mode === "edit" ? "is-on" : ""}
            aria-pressed={mode === "edit"}
            onClick={() => setMode("edit")}
          >
            Edit
          </button>
        </div>
        {mode === "edit" && (
          <button type="button" className="ghost" onClick={load}>
            Muat ulang
          </button>
        )}
      </div>

      {presets === null && <div className="empty">Memuat preset…</div>}
      {presets?.length === 0 && <div className="empty">Belum ada preset tersimpan.</div>}

      {presets && presets.length > 0 && mode === "run" && (
        <div className="preset-grid">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`preset-key${activeId === p.id ? " is-active" : ""}`}
              onClick={() => void goto(p)}
              disabled={busyId === p.id}
              title={p.name ? `${p.id}. ${p.name}` : `Preset ${p.id}`}
            >
              <span className="preset-key-id">{p.id}</span>
              <span className="preset-key-name">{p.name || "Tanpa nama"}</span>
            </button>
          ))}
        </div>
      )}

      {presets && presets.length > 0 && mode === "edit" && (
        <div className="preset-grid edit">
          {presets.map((p) => (
            <div key={p.id} className="preset-key edit">
              <button
                type="button"
                className="preset-key-main"
                onClick={() => {
                  setSaveId(String(p.id));
                  setSaveName(p.name);
                }}
                title="Pilih untuk diisi ke form"
              >
                <span className="preset-key-id">{p.id}</span>
                <span className="preset-key-name">{p.name || "Tanpa nama"}</span>
                <span className="preset-key-meta">
                  pan {p.azimuth} · tilt {p.elevation} · zoom {p.zoom}
                </span>
              </button>
              <button
                type="button"
                className="preset-key-del"
                onClick={() => setConfirmDelete(p)}
              >
                Hapus
              </button>
            </div>
          ))}
        </div>
      )}

      {mode === "edit" && (
        <form className="preset-save" onSubmit={save}>
          <div className="row">
            <label className="field" style={{ width: 76 }}>
              ID
              <input
                type="number"
                min={1}
                max={300}
                value={saveId}
                onChange={(e) => setSaveId(e.target.value)}
                placeholder="1–300"
              />
            </label>
            <label className="field grow">
              Nama preset
              <input
                type="text"
                maxLength={20}
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="mis. Panggung"
              />
            </label>
            <button
              type="submit"
              className="primary"
              disabled={!saveId || !saveName.trim()}
              style={{ alignSelf: "flex-end" }}
            >
              Simpan
            </button>
          </div>
          <span className="hint">Menyimpan memakai posisi kamera saat ini.</span>
        </form>
      )}

      {confirmDelete && (
        <div className="dialog-backdrop" onClick={() => setConfirmDelete(null)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <strong>Hapus preset?</strong>
            <span className="hint">
              Preset {confirmDelete.id} &quot;{confirmDelete.name}&quot; akan dihapus dari kamera.
            </span>
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="ghost" onClick={() => setConfirmDelete(null)}>Batal</button>
              <button type="button" className="danger" onClick={() => doDelete(confirmDelete)}>Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
