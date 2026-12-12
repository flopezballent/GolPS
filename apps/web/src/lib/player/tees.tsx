"use client";

import { useCallback, useSyncExternalStore } from "react";
import { TEE_COLORS, type TeeColor } from "@golps/core";

/** Colores de los tees (chip de selección y marca en la ronda). */
export const TEE_STYLE: Record<TeeColor, { bg: string; fg: string; ring: string }> = {
  black: { bg: "#111111", fg: "#ffffff", ring: "#111111" },
  blue: { bg: "#1d4ed8", fg: "#ffffff", ring: "#1d4ed8" },
  white: { bg: "#ffffff", fg: "#111111", ring: "#111111" },
  red: { bg: "#dc2626", fg: "#ffffff", ring: "#dc2626" },
};

const KEY = "golps.tee";
const EVENT = "golps:tee";

function read(): TeeColor {
  try {
    const v = localStorage.getItem(KEY);
    return (TEE_COLORS as readonly string[]).includes(v ?? "") ? (v as TeeColor) : "white";
  } catch {
    return "white";
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

/** Último tee elegido en este dispositivo (Blancas por defecto). */
export function useTee(): [TeeColor, (t: TeeColor) => void] {
  const tee = useSyncExternalStore(subscribe, read, () => "white" as TeeColor);
  const setTee = useCallback((t: TeeColor) => {
    try {
      localStorage.setItem(KEY, t);
    } catch {
      // sin almacenamiento: no se recuerda, pero no rompe
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [tee, setTee];
}

/** Punto de color del tee (para encabezados). */
export function TeeDot({ tee, size = 12 }: { tee: TeeColor; size?: number }) {
  const s = TEE_STYLE[tee];
  return (
    <span
      aria-hidden
      className="inline-block shrink-0 rounded-full"
      style={{ width: size, height: size, background: s.bg, boxShadow: `0 0 0 1.5px ${tee === "white" || tee === "black" ? "#9ca3af" : s.ring}` }}
    />
  );
}
