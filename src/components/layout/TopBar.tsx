"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import type { DeviceSummary } from "@/lib/client/types";

interface StatusResponse {
  connected: boolean;
  device: DeviceSummary | null;
  position: { elevation: number; azimuth: number; zoom: number };
}

export function TopBar({ onLogout }: { onLogout: () => void }) {
  const [status, setStatus] = useState<StatusResponse | null>(null);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const d = await api<StatusResponse>("/api/camera/status");
        if (alive) setStatus(d);
      } catch {
        if (alive) setStatus({ connected: false, device: null, position: { elevation: 0, azimuth: 0, zoom: 0 } });
      }
    };
    void tick();
    const t = window.setInterval(tick, 5000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, []);

  const device = status?.device;

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark">◉</span>
        <div>
          <div className="title">Kontrol PTZ</div>
          <div className="sub">
            {device
              ? `${device.deviceName} · ${device.model} · fw ${device.firmwareVersion}`
              : "Kamera Hikvision di LAN"}
          </div>
        </div>
      </div>
      <div className="spacer" />
      <div className="status-pill">
        <span className={`dot ${status?.connected ? "on" : status === null ? "" : "off"}`} />
        {status === null ? "Memeriksa…" : status.connected ? "Terhubung" : "Terputus"}
      </div>
      <button className="ghost" onClick={onLogout}>
        Keluar
      </button>
    </header>
  );
}
