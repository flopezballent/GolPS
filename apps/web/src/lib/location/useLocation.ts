"use client";

import { useEffect, useState } from "react";
import type { GeoFix, LocationError, LocationSource } from "@golps/core";
import { isNativeApp } from "@/lib/native/platform";
import { browserLocationSource } from "./browser";

/**
 * Escucha la ubicación mientras `enabled` sea true.
 * `background`: dentro de la app de iPhone, sigue con la app en segundo plano y el teléfono
 * bloqueado (durante la ronda). En el navegador no cambia nada.
 */
export function useLocation(enabled: boolean, { background = false }: { background?: boolean } = {}) {
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [error, setError] = useState<LocationError | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let stop: (() => void) | undefined;
    let alive = true;
    const start = (source: LocationSource) => {
      if (!alive) return;
      stop = source.watch(
        (f) => {
          setFix(f);
          setError(null);
        },
        setError,
      );
    };
    if (isNativeApp()) {
      // El plugin nativo se carga solo dentro de la app.
      void import("./native").then(({ nativeLocationSource }) => start(nativeLocationSource(background)));
    } else {
      start(browserLocationSource);
    }
    return () => {
      alive = false;
      stop?.();
    };
  }, [enabled, background]);

  return { fix, error };
}
