"use client";

import type { PanelId } from "@/lib/client/layout";

interface PanelProps {
  id: PanelId;
  title: string;
  locked: boolean;
  isDesktop: boolean;
  span: 1 | 2;
  height: number | null;
  collapsed: boolean;
  dragging: boolean;
  dropTarget: boolean;
  resizing: boolean;
  onToggleCollapse: () => void;
  onToggleSpan: () => void;
  onDragStart: (e: React.PointerEvent) => void;
  onDragMove: (e: React.PointerEvent) => void;
  onDragEnd: (e: React.PointerEvent) => void;
  onResizeStart: (e: React.PointerEvent, corner: boolean) => void;
  onResizeMove: (e: React.PointerEvent) => void;
  onResizeEnd: (e: React.PointerEvent) => void;
  onGripKeyDown: (e: React.KeyboardEvent) => void;
  children: React.ReactNode;
}

export function Panel({
  id,
  title,
  locked,
  isDesktop,
  span,
  height,
  collapsed,
  dragging,
  dropTarget,
  resizing,
  onToggleCollapse,
  onToggleSpan,
  onDragStart,
  onDragMove,
  onDragEnd,
  onResizeStart,
  onResizeMove,
  onResizeEnd,
  onGripKeyDown,
  children
}: PanelProps) {
  return (
    <section
      className={[
        "panel",
        collapsed ? "is-collapsed" : "",
        dragging ? "is-dragging" : "",
        dropTarget ? "is-drop-target" : "",
        resizing ? "is-resizing" : ""
      ]
        .filter(Boolean)
        .join(" ")}
      data-panel-id={id}
      style={{
        height: collapsed || height === null ? undefined : height,
        gridColumn: isDesktop ? `span ${span}` : undefined
      }}
    >
      <header className="panel-head">
        <span
          className="panel-grip"
          role="button"
          tabIndex={locked ? -1 : 0}
          aria-label={`Pindahkan panel ${title}`}
          aria-disabled={locked}
          title={locked ? "Layout terkunci" : "Tarik untuk memindahkan panel"}
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          onLostPointerCapture={onDragEnd}
          onKeyDown={onGripKeyDown}
        >
          ⠿
        </span>
        <h2 className="panel-title">{title}</h2>
        <div className="panel-actions">
          {isDesktop && (
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleSpan}
              disabled={locked}
              aria-label={span === 2 ? "Jadikan setengah lebar" : "Jadikan lebar penuh"}
              title={span === 2 ? "Setengah lebar" : "Lebar penuh"}
            >
              {span === 2 ? "▭" : "▬"}
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? `Buka panel ${title}` : `Ciutkan panel ${title}`}
            title={collapsed ? "Buka" : "Ciutkan"}
          >
            {collapsed ? "▸" : "▾"}
          </button>
        </div>
      </header>

      {!collapsed && (
        <div className="panel-body">{children}</div>
      )}

      {!collapsed && (
        <>
          <div
            className="panel-resize"
            role="separator"
            aria-orientation="horizontal"
            aria-label={`Ubah tinggi panel ${title}`}
            title={locked ? "Layout terkunci" : "Tarik untuk mengubah tinggi"}
            onPointerDown={(e) => onResizeStart(e, false)}
            onPointerMove={onResizeMove}
            onPointerUp={onResizeEnd}
            onPointerCancel={onResizeEnd}
          >
            <span />
          </div>
          {isDesktop && (
            <div
              className="panel-resize-corner"
              role="separator"
              aria-label={`Ubah tinggi dan lebar panel ${title}`}
              title={locked ? "Layout terkunci" : "Tarik untuk mengubah tinggi/lebar"}
              onPointerDown={(e) => onResizeStart(e, true)}
              onPointerMove={onResizeMove}
              onPointerUp={onResizeEnd}
              onPointerCancel={onResizeEnd}
            />
          )}
        </>
      )}
    </section>
  );
}
