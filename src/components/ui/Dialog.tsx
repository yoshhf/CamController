"use client";

import { useEffect, useRef } from "react";

interface DialogProps {
  title: string;
  children?: React.ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Minimal accessible modal: Esc cancels, focus moves inside, backdrop cancels. */
export function Dialog({
  title,
  children,
  confirmLabel = "Lanjutkan",
  danger,
  onConfirm,
  onCancel
}: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [onCancel]);

  return (
    <div className="dialog-backdrop" onClick={onCancel} role="presentation">
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        <strong>{title}</strong>
        {children}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="ghost" onClick={onCancel}>
            Batal
          </button>
          <button className={danger ? "danger" : "primary"} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
