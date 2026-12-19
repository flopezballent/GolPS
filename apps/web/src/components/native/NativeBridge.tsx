"use client";

import { useEffect } from "react";
import { isNativeApp } from "@/lib/native/platform";

/**
 * Conexión con la app nativa de iPhone. En el navegador no hace nada (ni carga los plugins):
 * todo lo nativo se importa recién después de confirmar que corre dentro de la app.
 */
export function NativeBridge() {
  useEffect(() => {
    if (!isNativeApp()) return;
    let stop: (() => void) | undefined;
    let alive = true;
    void import("@/lib/native/auth").then(({ listenAuthReturn }) => {
      if (alive) stop = listenAuthReturn();
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, []);
  return null;
}
