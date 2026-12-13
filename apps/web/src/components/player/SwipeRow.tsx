"use client";

import { useRef, useState, type ReactNode } from "react";

/** Ancho del botón que aparece al deslizar. */
const ACTION_W = 96;

/**
 * Fila que se desliza hacia la izquierda para mostrar una acción (p. ej. Eliminar).
 * El deslizamiento vertical sigue scrolleando la página; un toque con la fila abierta la cierra.
 */
export function SwipeRow({
  children,
  open,
  onOpenChange,
  action,
  className = "",
}: {
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  action: ReactNode;
  className?: string;
}) {
  const start = useRef<{ x: number; y: number; base: number } | null>(null);
  const axis = useRef<"x" | "y" | null>(null);
  const moved = useRef(false);
  const [drag, setDrag] = useState<number | null>(null);

  const offset = drag ?? (open ? -ACTION_W : 0);

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, base: open ? -ACTION_W : 0 };
    axis.current = null;
    moved.current = false;
  }

  function onPointerMove(e: React.PointerEvent) {
    const s = start.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!axis.current) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      axis.current = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (axis.current === "x") (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (axis.current !== "x") return;
    moved.current = true;
    setDrag(Math.min(0, Math.max(-ACTION_W * 1.4, s.base + dx)));
  }

  function onPointerUp() {
    if (axis.current === "x" && drag !== null) onOpenChange(drag < -ACTION_W / 2);
    start.current = null;
    axis.current = null;
    setDrag(null);
  }

  return (
    <div className={`relative overflow-hidden rounded-[20px] ${className}`}>
      <div className="absolute inset-y-0 right-0 flex" style={{ width: ACTION_W }} aria-hidden={!open}>
        {action}
      </div>
      <div
        className={`relative touch-pan-y ${drag === null ? "transition-transform duration-200" : ""}`}
        style={{ transform: `translateX(${offset}px)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={(e) => {
          // Después de deslizar, o con la fila abierta, el toque no navega: solo cierra.
          if (moved.current || open) {
            e.preventDefault();
            e.stopPropagation();
            if (!moved.current) onOpenChange(false);
          }
          moved.current = false;
        }}
      >
        {children}
      </div>
    </div>
  );
}
