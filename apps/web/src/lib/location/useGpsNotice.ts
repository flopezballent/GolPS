"use client";

import { useEffect, useRef, useState } from "react";
import { GPS_STALE_MS, gpsNotice, type GeoFix, type GpsNotice } from "@golps/core";

/**
 * Aviso sutil de baja precisión. El "arranque" del GPS (cuando es normal que esté impreciso y
 * conviene esperar) empieza al activar, al volver a la app y después de un rato sin lecturas.
 * `fix` null (o modo prueba): sin aviso.
 */
export function useGpsNotice(fix: GeoFix | null, enabled: boolean): GpsNotice | null {
  const [notice, setNotice] = useState<GpsNotice | null>(null);
  const fixRef = useRef(fix);
  const warmingSince = useRef(0);
  const lastFixAt = useRef<number | null>(null);
  const tickRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!enabled) return;
    warmingSince.current = Date.now();
    // La hora de la lectura es la de llegada (la del navegador puede venir de otra base).
    const tick = () => {
      const f = fixRef.current;
      const now = Date.now();
      setNotice(f ? gpsNotice({ ...f, timestamp: lastFixAt.current ?? now }, now, warmingSince.current) : null);
    };
    tickRef.current = tick;
    const id = setInterval(tick, 3_000);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      warmingSince.current = Date.now(); // al volver de pantalla bloqueada el GPS vuelve a afinar
      tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      tickRef.current = () => {};
    };
  }, [enabled]);

  useEffect(() => {
    fixRef.current = fix;
    if (fix) {
      const t = Date.now();
      // Una lectura nueva después de un hueco: el GPS vuelve a afinar.
      if (lastFixAt.current != null && t - lastFixAt.current > GPS_STALE_MS) warmingSince.current = t;
      lastFixAt.current = t;
    }
    const id = setTimeout(() => tickRef.current(), 0);
    return () => clearTimeout(id);
  }, [fix]);

  return enabled ? notice : null;
}
