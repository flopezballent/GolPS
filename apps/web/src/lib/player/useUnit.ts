"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { DistanceUnit } from "@golps/core";

const KEY = "golps.unit";
const EVENT = "golps:unit";

function read(): DistanceUnit {
  try {
    return localStorage.getItem(KEY) === "m" ? "m" : "yd";
  } catch {
    return "yd";
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Unidad preferida del jugador (yardas por defecto), persistida en el dispositivo. */
export function useUnit(): [DistanceUnit, (u: DistanceUnit) => void] {
  const unit = useSyncExternalStore(subscribe, read, () => "yd" as DistanceUnit);
  const setUnit = useCallback((u: DistanceUnit) => {
    try {
      localStorage.setItem(KEY, u);
    } catch {
      // sin almacenamiento: no persiste, pero no rompe
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [unit, setUnit];
}
