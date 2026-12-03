"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, post } from "@/lib/client/api";
import type { SessionInfo } from "@/lib/client/types";
import type { ToastKind } from "@/components/ui/Toasts";

interface PtzPanelProps {
  session: SessionInfo;
  onErr: (err: unknown, what: string) => void;
  push: (text: string, kind?: ToastKind) => void;
}

const ZERO = { pan: 0, tilt: 0, zoom: 0 };

/**
 * Direction -> velocities. Signs measured on the device:
 * +pan = right, -tilt = up, +zoom = zoom in.
 */
function dirVector(dir: string, speed: number) {
  const pan = dir.includes("left") ? -speed : dir.includes("right") ? speed : 0;
  const tilt = dir.startsWith("up") ? -speed : dir.startsWith("down") ? speed : 0;
  return { pan, tilt };
}

export function PtzPanel({ session, onErr, push }: PtzPanelProps) {
  const [speed, setSpeed] = useState(20);
  const [zoomSpeed, setZoomSpeed] = useState(20);
  const [busyStop, setBusyStop] = useState(false);
  const [stopFailed, setStopFailed] = useState(false);
  const [moving, setMoving] = useState(false);
  const [absPos, setAbsPos] = useState({ elevation: 100, azimuth: 1800, zoom: 20 });

  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zoomTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* Seed the absolute form with the camera's real position once. */
  useEffect(() => {
    let alive = true;
    api<{ position: { elevation: number; azimuth: number; zoom: number } }>("/api/camera/status")
      .then((s) => {
        if (alive && s.position) setAbsPos(s.position);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const send = useCallback(
    async (body: { pan: number; tilt: number; zoom: number }): Promise<boolean> => {
      try {
        await post("/api/camera/ptz/move", body);
        return true;
      } catch (err) {
        onErr(err, "gerak");
        return false;
      }
    },
    [onErr]
  );

  const stop = useCallback(async () => {
    if (stopTimer.current) {
      clearTimeout(stopTimer.current);
      stopTimer.current = null;
    }
    if (zoomTimer.current) {
      clearTimeout(zoomTimer.current);
      zoomTimer.current = null;
    }
    setBusyStop(true);
    try {
      await post("/api/camera/ptz/stop");
      setStopFailed(false);
      setMoving(false);
    } catch (err) {
      setStopFailed(true);
      onErr(err, "stop");
    } finally {
      setBusyStop(false);
    }
  }, [onErr]);

  const hold = useCallback(
    async (dir: string) => {
      const v = dirVector(dir, speed);
      const ok = await send({ ...v, zoom: 0 });
      if (!ok) return;
      setMoving(true);
      if (stopTimer.current) clearTimeout(stopTimer.current);
      stopTimer.current = setTimeout(
        () => void stop(),
        Math.min(session.maxContinuousMoveMs, 5000)
      );
    },
    [send, session.maxContinuousMoveMs, speed, stop]
  );

  const release = useCallback(() => void stop(), [stop]);

  /* Stop if the tab is hidden or the window loses focus mid-move. */
  useEffect(() => {
    const onBlur = () => void stop();
    const onVis = () => {
      if (document.visibilityState === "hidden") void stop();
    };
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [stop]);

  const zoomDir = useCallback(
    async (sign: number) => {
      const ok = await send({ pan: 0, tilt: 0, zoom: sign * zoomSpeed });
      if (!ok) return;
      setMoving(true);
      if (zoomTimer.current) clearTimeout(zoomTimer.current);
      zoomTimer.current = setTimeout(() => void stop(), 900);
    },
    [send, stop, zoomSpeed]
  );

  async function gotoAbsolute() {
    try {
      await post("/api/camera/ptz/absolute", absPos);
      push("Bergerak ke posisi absolut…", "ok");
    } catch (err) {
      onErr(err, "posisi absolut");
    }
  }

  async function gotoHome() {
    try {
      await post("/api/camera/presets/goto", { id: 1 });
      push("Kembali ke preset 1", "ok");
    } catch (err) {
      onErr(err, "preset");
    }
  }

  const btn = (dir: string, label: string) => (
    <button
      type="button"
      aria-label={dir}
      className="pad-btn"
      onPointerDown={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        void hold(dir);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );

  return (
    <>
      {stopFailed && (
        <div className="error" role="alert">
          Stop belum terkonfirmasi oleh kamera. Tekan STOP lagi sampai berhasil.
        </div>
      )}

      <div className="pad">
        {btn("up-left", "↖")}
        {btn("up", "↑")}
        {btn("up-right", "↗")}
        {btn("left", "←")}
        <button
          type="button"
          className="pad-btn center stop"
          onClick={stop}
          disabled={busyStop}
          aria-label="stop"
        >
          STOP
        </button>
        {btn("right", "→")}
        {btn("down-left", "↙")}
        {btn("down", "↓")}
        {btn("down-right", "↘")}
      </div>

      <label className="field">
        Kecepatan pan/tilt: <strong>{speed}</strong>
        <input
          type="range"
          min={5}
          max={100}
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
        />
      </label>

      <label className="field">
        Kecepatan zoom: <strong>{zoomSpeed}</strong>
        <input
          type="range"
          min={5}
          max={100}
          value={zoomSpeed}
          onChange={(e) => setZoomSpeed(Number(e.target.value))}
        />
      </label>

      <div className="row">
        <button type="button" onClick={() => void zoomDir(1)}>
          Zoom +
        </button>
        <button type="button" onClick={() => void zoomDir(-1)}>
          Zoom −
        </button>
      </div>

      <details className="abs">
        <summary>Posisi absolut</summary>
        <div className="row" style={{ marginTop: 10 }}>
          <label className="field grow">
            Tilt (0–900)
            <input
              type="number"
              min={0}
              max={900}
              value={absPos.elevation}
              onChange={(e) => setAbsPos({ ...absPos, elevation: Number(e.target.value) })}
            />
          </label>
          <label className="field grow">
            Pan (0–3600)
            <input
              type="number"
              min={0}
              max={3600}
              value={absPos.azimuth}
              onChange={(e) => setAbsPos({ ...absPos, azimuth: Number(e.target.value) })}
            />
          </label>
          <label className="field grow">
            Zoom (10–250)
            <input
              type="number"
              min={10}
              max={250}
              value={absPos.zoom}
              onChange={(e) => setAbsPos({ ...absPos, zoom: Number(e.target.value) })}
            />
          </label>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <button type="button" className="primary" onClick={() => void gotoAbsolute()}>
            Pergi ke posisi
          </button>
          <button type="button" onClick={() => void gotoHome()}>
            Home (preset 1)
          </button>
        </div>
      </details>

      {moving && (
        <button type="button" className="floating-stop" onClick={stop} aria-label="Hentikan gerakan">
          ■ STOP
        </button>
      )}
    </>
  );
}
