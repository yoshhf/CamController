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

type Velocity = { pan: number; tilt: number; zoom: number };

/**
 * Direction -> velocities. Signs measured on the device:
 * +pan = right, -tilt = up, +zoom = zoom in.
 */
function dirVector(dir: string, speed: number): Velocity {
  const pan = dir.includes("left") ? -speed : dir.includes("right") ? speed : 0;
  const tilt = dir.startsWith("up") ? -speed : dir.startsWith("down") ? speed : 0;
  return { pan, tilt, zoom: 0 };
}

function PadArrow({ rotate }: { rotate: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ transform: `rotate(${rotate}deg)`, transformBox: "fill-box", transformOrigin: "center" }}
    >
      <path d="M12 18V6" />
      <path d="m6.5 11.5 5.5-5.5 5.5 5.5" />
    </svg>
  );
}

export function PtzPanel({ session, onErr, push }: PtzPanelProps) {
  const [speed, setSpeed] = useState(20);
  const [zoomSpeed, setZoomSpeed] = useState(20);
  const [busyStop, setBusyStop] = useState(false);
  const [stopFailed, setStopFailed] = useState(false);
  const [moving, setMoving] = useState(false);
  const [absPos, setAbsPos] = useState({ elevation: 100, azimuth: 1800, zoom: 20 });

  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** True while a movement button is physically held down. */
  const pressed = useRef(false);
  /** Pointer driving the motion, so an extra finger cannot stop it. */
  const activePointer = useRef<number | null>(null);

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

  /* Always send stop; never leave the camera moving after a failure. */
  const sendStop = useCallback(async () => {
    try {
      await post("/api/camera/ptz/stop");
      setStopFailed(false);
    } catch (err) {
      setStopFailed(true);
      onErr(err, "stop");
    }
  }, [onErr]);

  const stop = useCallback(() => {
    pressed.current = false;
    activePointer.current = null;
    if (stopTimer.current) {
      clearTimeout(stopTimer.current);
      stopTimer.current = null;
    }
    // Hide the moving indicator immediately; the request finishes in the background.
    setMoving(false);
    setBusyStop(true);
    void sendStop().finally(() => setBusyStop(false));
  }, [sendStop]);

  /**
   * Press handler shared by pan/tilt and zoom. Sends one continuous-move
   * command, then guarantees a stop arrives after it once the finger lifts.
   */
  const beginMove = useCallback(
    (body: Velocity, pointerId: number) => {
      if (pressed.current) return; // ignore duplicate / second fingers
      pressed.current = true;
      activePointer.current = pointerId;
      setMoving(true);

      if (stopTimer.current) clearTimeout(stopTimer.current);
      stopTimer.current = setTimeout(
        () => stop(),
        Math.min(session.maxContinuousMoveMs, 5000)
      );

      void (async () => {
        try {
          await post("/api/camera/ptz/move", body);
        } catch (err) {
          if (stopTimer.current) {
            clearTimeout(stopTimer.current);
            stopTimer.current = null;
          }
          pressed.current = false;
          activePointer.current = null;
          setMoving(false);
          void sendStop();
          onErr(err, "gerak");
          return;
        }
        // The finger may have lifted while this request was still in flight.
        // The camera could receive the move after our stop, so stop once more:
        // this second stop is guaranteed to be processed after the move.
        if (!pressed.current) void sendStop();
      })();
    },
    [session.maxContinuousMoveMs, stop, onErr, sendStop]
  );

  const release = useCallback(() => {
    if (!pressed.current) return; // dedupe pointerup + lostpointercapture
    stop();
  }, [stop]);

  /* Fallback: stop even if a button misses pointerup/pointercancel. */
  useEffect(() => {
    const onUp = (e: PointerEvent) => {
      if (!pressed.current) return;
      if (activePointer.current !== null && e.pointerId !== activePointer.current) return;
      release();
    };
    const onBlur = () => release();
    const onVis = () => {
      if (document.visibilityState === "hidden") release();
    };
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [release]);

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

  const pressProps = (body: Velocity) => ({
    onPointerDown: (e: React.PointerEvent) => {
      // Left mouse only; touch/pen always report button === 0.
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        /* capture unsupported: the window pointerup fallback still stops */
      }
      beginMove(body, e.pointerId);
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (activePointer.current === e.pointerId) release();
    },
    onPointerCancel: (e: React.PointerEvent) => {
      if (activePointer.current === e.pointerId) release();
    },
    onLostPointerCapture: (e: React.PointerEvent) => {
      if (activePointer.current === e.pointerId) release();
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault()
  });

  const btn = (dir: string, rotate: number) => (
    <button type="button" aria-label={dir} className="pad-btn" {...pressProps(dirVector(dir, speed))}>
      <PadArrow rotate={rotate} />
    </button>
  );

  return (
    <div className="ptz-panel">
      {stopFailed && (
        <div className="error" role="alert">
          Stop belum terkonfirmasi oleh kamera. Tekan STOP lagi sampai berhasil.
        </div>
      )}

      <div className="pad">
        {btn("up-left", 315)}
        {btn("up", 0)}
        {btn("up-right", 45)}
        {btn("left", 270)}
        <button
          type="button"
          className="pad-btn center stop"
          onPointerDown={(e) => {
            e.preventDefault();
            stop();
          }}
          disabled={busyStop}
          aria-label="stop"
        >
          STOP
        </button>
        {btn("right", 90)}
        {btn("down-left", 225)}
        {btn("down", 180)}
        {btn("down-right", 135)}
      </div>

      <div className="hint pad-hint">
        Tekan &amp; tahan tombol untuk bergerak, lepaskan untuk berhenti.
      </div>

      <label className="field">
        <span className="field-head">
          <span>Kecepatan pan/tilt</span>
          <strong>{speed}</strong>
        </span>
        <input
          type="range"
          min={5}
          max={100}
          value={speed}
          style={{ "--fill": `${((speed - 5) / 95) * 100}%` } as React.CSSProperties}
          onChange={(e) => setSpeed(Number(e.target.value))}
        />
      </label>

      <label className="field">
        <span className="field-head">
          <span>Kecepatan zoom</span>
          <strong>{zoomSpeed}</strong>
        </span>
        <input
          type="range"
          min={5}
          max={100}
          value={zoomSpeed}
          style={{ "--fill": `${((zoomSpeed - 5) / 95) * 100}%` } as React.CSSProperties}
          onChange={(e) => setZoomSpeed(Number(e.target.value))}
        />
      </label>

      <div className="row">
        <button
          type="button"
          className="grow"
          {...pressProps({ pan: 0, tilt: 0, zoom: zoomSpeed })}
        >
          Zoom +
        </button>
        <button
          type="button"
          className="grow"
          {...pressProps({ pan: 0, tilt: 0, zoom: -zoomSpeed })}
        >
          Zoom −
        </button>
      </div>

      <details className="abs">
        <summary>Posisi absolut</summary>
        <div className="row" style={{ marginTop: 12 }}>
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
        <div className="row" style={{ marginTop: 12 }}>
          <button type="button" className="primary" onClick={() => void gotoAbsolute()}>
            Pergi ke posisi
          </button>
          <button type="button" onClick={() => void gotoHome()}>
            Home (preset 1)
          </button>
        </div>
      </details>

      {moving && (
        <button
          type="button"
          className="floating-stop"
          onPointerDown={(e) => {
            e.preventDefault();
            stop();
          }}
          aria-label="Hentikan gerakan"
        >
          ■ STOP
        </button>
      )}
    </div>
  );
}
