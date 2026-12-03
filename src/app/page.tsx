"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import type { SessionInfo } from "@/lib/client/types";
import { LoginView } from "@/components/LoginView";
import { TopBar } from "@/components/layout/TopBar";
import { ResizableLayout } from "@/components/layout/ResizableLayout";
import { PreviewPanel } from "@/components/camera/PreviewPanel";
import { PtzPanel } from "@/components/camera/PtzPanel";
import { PresetPanel } from "@/components/camera/PresetPanel";
import { Toasts, useToasts } from "@/components/ui/Toasts";

export default function Page() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const s = await api<SessionInfo>("/api/auth/session");
      setSession(s);
    } catch {
      setSession(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (loading) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <p className="hint">Memuat…</p>
        </div>
      </div>
    );
  }

  if (!session?.authenticated) return <LoginView onDone={() => void refresh()} />;
  return <Controller session={session} onLogout={() => setSession(null)} />;
}

function Controller({ session, onLogout }: { session: SessionInfo; onLogout: () => void }) {
  const { toasts, push } = useToasts();

  const logout = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST", body: "{}" });
    } catch {
      /* cookie may already be gone */
    }
    onLogout();
  }, [onLogout]);

  const onErr = useCallback(
    (err: unknown, what: string) => {
      const unauthorized = err instanceof Error && (err as { status?: number }).status === 401;
      if (unauthorized) {
        onLogout();
        return;
      }
      push(err instanceof Error ? err.message : `Gagal: ${what}`, "err");
    },
    [onLogout, push]
  );

  return (
    <div className="shell">
      <TopBar onLogout={() => void logout()} />
      <ResizableLayout
        panels={[
          { id: "preview", node: <PreviewPanel session={session} onErr={onErr} push={push} /> },
          { id: "ptz", node: <PtzPanel session={session} onErr={onErr} push={push} /> },
          { id: "presets", node: <PresetPanel onErr={onErr} push={push} /> }
        ]}
      />
      <Toasts toasts={toasts} />
    </div>
  );
}
