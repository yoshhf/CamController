"use client";

import { STREAM_LABEL, type StreamChannel } from "@/lib/client/types";

const CHANNELS: StreamChannel[] = [103, 102, 101];

interface ResolutionOptionsProps {
  value: StreamChannel;
  onChange: (q: StreamChannel) => void;
}

/** Shared resolution picker (dialog + desktop info panel). */
export function ResolutionOptions({ value, onChange }: ResolutionOptionsProps) {
  return (
    <div className="res-list" role="radiogroup" aria-label="Pilih resolusi">
      {CHANNELS.map((ch) => (
        <label
          key={ch}
          className={`res-option ${Number(value) === Number(ch) ? "selected" : ""}`}
        >
          <input
            type="radio"
            name="resolution"
            checked={Number(value) === Number(ch)}
            onChange={() => onChange(ch)}
          />
          <span className="res-text">
            <span className="res-name">{STREAM_LABEL[ch].name}</span>
            <span className="res-meta">
              {STREAM_LABEL[ch].size} · {STREAM_LABEL[ch].note}
            </span>
          </span>
        </label>
      ))}
    </div>
  );
}
