"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import type { SessionInfo, StreamChannel } from "@/lib/client/types";
import { useMediaQuery, usePersistedState } from "@/lib/client/hooks";
import { LoginView } from "@/components/LoginView";
import { AppLayout } from "@/components/layout/AppLayout";
import { DesktopLayout } from "@/components/layout/DesktopLayout";
import { CameraStage } from "@/components/camera/CameraStage";
import { InfoPanel } from "@/components/camera/InfoPanel";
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
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [quality, setQuality] = usePersistedState<StreamChannel>("ptz.preview.quality", 103);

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

  const stage = (
    <CameraStage
      quality={quality}
      onQuality={setQuality}
      demo={session.demo}
      showSettings={!isDesktop}
    />
  );
  const info = <InfoPanel quality={quality} onQuality={setQuality} demo={session.demo} />;
  const ptz = <PtzPanel session={session} onErr={onErr} push={push} />;
  const presets = <PresetPanel onErr={onErr} push={push} />;

  return (
    <>
      {isDesktop ? (
        <DesktopLayout leftTop={stage} leftBottom={info} ptz={ptz} presets={presets} />
      ) : (
        <AppLayout stage={stage} ptz={ptz} presets={presets} />
      )}
      <Toasts toasts={toasts} />
    </>
  );
}
