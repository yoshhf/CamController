"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/client/api";

export function LoginView({ onDone }: { onDone: () => void }) {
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
      setError(err instanceof ApiError ? err.message : "Login gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="brand">
          <span className="brand-mark">◉</span>
          <div>
            <h1>Kontrol PTZ Kamera</h1>
            <p>Hikvision DS-2DE4225IW-DE · LAN</p>
          </div>
        </div>
        <p className="hint">
          Masukkan password aplikasi lokal (bukan password kamera). Password kamera hanya
          dipakai di server.
        </p>
        {error && <div className="error" role="alert">{error}</div>}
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
