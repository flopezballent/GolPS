"use client";

import { useEffect, useState } from "react";
import type { GeoFix, LocationError } from "@golps/core";
import { browserLocationSource } from "./browser";

/** Escucha la ubicación mientras `enabled` sea true. */
export function useLocation(enabled: boolean) {
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [error, setError] = useState<LocationError | null>(null);

  useEffect(() => {
    if (!enabled) return;
    return browserLocationSource.watch(
      (f) => {
        setFix(f);
        setError(null);
      },
      setError,
    );
  }, [enabled]);

  return { fix, error };
}
