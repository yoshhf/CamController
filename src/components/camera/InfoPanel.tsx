"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { STREAM_LABEL, type PTZPosition, type StreamChannel } from "@/lib/client/types";
import { ResolutionOptions } from "@/components/camera/ResolutionOptions";

interface StatusResponse {
  connected: boolean;
  position?: PTZPosition;
  device?: { deviceName?: string; model?: string } | null;
  presetCount?: number;
}

interface InfoPanelProps {
  quality: StreamChannel;
  onQuality: (q: StreamChannel) => void;
  demo?: boolean;
}

function sourceLabel(q: StreamChannel): string {
  if (q === 101) return "Snapshot 1080p";
  if (q === 102) return "Live hemat";
  return "Live sedang";
}

export function InfoPanel({ quality, onQuality, demo }: InfoPanelProps) {
  const [status, setStatus] = useState<StatusResponse | null>(null);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const s = await api<StatusResponse>("/api/camera/status");
        if (alive) setStatus(s);
      } catch {
        if (alive) setStatus({ connected: false });
      }
    };
    void tick();
    const t = window.setInterval(tick, 5000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, []);

  const pos = status?.position;
  const device = status?.device;

  return (
    <div className="info-panel">
      <div className="info-head">
        <h2>Pengaturan &amp; Informasi</h2>
        <span className={`info-pill ${demo ? "demo" : status?.connected ? "on" : "off"}`}>
          <span className={`dot ${demo ? "on" : status?.connected ? "on" : "off"}`} />
          {demo ? "Demo" : status === null ? "Memeriksa…" : status.connected ? "Terhubung" : "Terputus"}
        </span>
      </div>

      <section className="info-section">
        <div className="info-section-title">Resolusi pratinjau</div>
        <ResolutionOptions value={quality} onChange={onQuality} />
      </section>

      <section className="info-section">
        <div className="info-section-title">Informasi</div>
        <dl className="info-grid">
          <div className="info-row">
            <dt>Sumber</dt>
            <dd>
              {sourceLabel(quality)} · {STREAM_LABEL[quality].size}
            </dd>
          </div>
          <div className="info-row">
            <dt>Perangkat</dt>
            <dd>{device?.model || device?.deviceName || "—"}</dd>
          </div>
          <div className="info-row">
            <dt>Posisi</dt>
            <dd>
              {pos
                ? `Pan ${pos.azimuth} · Tilt ${pos.elevation} · Zoom ${pos.zoom}`
                : "—"}
            </dd>
          </div>
          <div className="info-row">
            <dt>Preset</dt>
            <dd>{status?.presetCount ?? "—"}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
