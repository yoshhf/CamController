"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, post } from "@/lib/client/api";
import type { Preset } from "@/lib/client/types";
import { usePersistedState } from "@/lib/client/hooks";
import { Dialog } from "@/components/ui/Dialog";
import type { ToastKind } from "@/components/ui/Toasts";

interface PresetPanelProps {
  onErr: (err: unknown, what: string) => void;
  push: (text: string, kind?: ToastKind) => void;
}

type PresetView = "main" | "edit";

export function PresetPanel({ onErr, push }: PresetPanelProps) {
  const [presets, setPresets] = useState<Preset[] | null>(null);
  const [query, setQuery] = useState("");
  const [saveId, setSaveId] = useState("");
  const [saveName, setSaveName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<Preset | null>(null);
  const [view, setView] = usePersistedState<PresetView>("ptz.presets.view", "main");

  const load = useCallback(async () => {
    try {
      const d = await api<{ presets: Preset[] }>("/api/camera/presets");
      setPresets(d.presets);
    } catch (err) {
      onErr(err, "daftar preset");
    }
  }, [onErr]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!presets) return null;
    const q = query.trim().toLowerCase();
    if (!q) return presets;
    return presets.filter((p) => p.name.toLowerCase().includes(q) || String(p.id) === q);
  }, [presets, query]);

  async function goto(id: number, name: string) {
    try {
      await post("/api/camera/presets/goto", { id });
      push(`Menuju preset: ${name}`, "ok");
    } catch (err) {
      onErr(err, "panggil preset");
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const id = Number(saveId);
    if (!id || !saveName.trim()) return;
    try {
      await post("/api/camera/presets/save", { id, name: saveName.trim() });
      push(`Preset ${id} disimpan di posisi kamera saat ini.`, "ok");
      setSaveId("");
      setSaveName("");
      await load();
    } catch (err) {
      onErr(err, "simpan preset");
    }
  }

  async function doDelete(p: Preset) {
    try {
      await post("/api/camera/presets/delete", { id: p.id });
      push(`Preset ${p.id} (${p.name}) dihapus.`, "ok");
      setConfirmDelete(null);
      await load();
    } catch (err) {
      onErr(err, "hapus preset");
    }
  }

  return (
    <div className="preset-panel">
      <div className="preset-head">
        <div className="seg" role="tablist" aria-label="Tampilan preset">
          <button
            type="button"
            role="tab"
            aria-selected={view === "main"}
            className={`seg-item ${view === "main" ? "active" : ""}`}
            onClick={() => setView("main")}
          >
            Utama
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "edit"}
            className={`seg-item ${view === "edit" ? "active" : ""}`}
            onClick={() => setView("edit")}
          >
            Edit
          </button>
        </div>
        <button type="button" className="ghost" onClick={() => void load()}>
          Muat ulang
        </button>
      </div>

      {filtered === null && <div className="empty">Memuat preset…</div>}
      {filtered?.length === 0 && <div className="empty">Tidak ada preset yang cocok.</div>}

      {/* ============ MAIN VIEW: Stream Deck style square buttons ============ */}
      {view === "main" && filtered && filtered.length > 0 && (
        <div className="streamdeck">
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              className="deck-btn"
              onClick={() => void goto(p.id, p.name)}
              title={p.name}
            >
              <span className="deck-index" aria-hidden="true">
                {String(p.id).padStart(2, "0")}
              </span>
              <span className="deck-label">{p.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* ============ EDIT VIEW: default list without "Pergi" ============ */}
      {view === "edit" && (
        <>
          <div className="row">
            <input
              type="text"
              className="search"
              placeholder="Cari preset…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Cari preset"
            />
          </div>

          {filtered && filtered.length > 0 && (
            <div className="presets">
              {filtered.map((p) => (
                <div key={p.id} className="preset">
                  <span className="name" title={p.name}>
                    {p.id}. {p.name}
                  </span>
                  <span className="meta">
                    pan {p.azimuth} · tilt {p.elevation} · zoom {p.zoom}
                  </span>
                  <span className="actions">
                    <button type="button" className="danger" onClick={() => setConfirmDelete(p)}>
                      Hapus
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}

          <details className="abs">
            <summary>Simpan preset baru</summary>
            <form className="row" style={{ marginTop: 12 }} onSubmit={save}>
              <label className="field" style={{ width: 96 }}>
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
                Nama (maks. 20 karakter)
                <input
                  type="text"
                  maxLength={20}
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="mis. Panggung"
                />
              </label>
              <button type="submit" className="primary" disabled={!saveId || !saveName.trim()}>
                Simpan
              </button>
            </form>
            <div className="hint">Preset disimpan pada posisi kamera saat ini.</div>
          </details>
        </>
      )}

      {confirmDelete && (
        <Dialog
          title="Hapus preset?"
          confirmLabel="Hapus"
          danger
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void doDelete(confirmDelete)}
        >
          <span className="hint">
            Preset {confirmDelete.id} “{confirmDelete.name}” akan dihapus dari kamera.
          </span>
        </Dialog>
      )}
    </div>
  );
}
