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
    let alive = true;
    const stops: (() => void)[] = [];
    // Vuelta del login (golps://auth/callback) y botones del aviso «¿Registrar golpe?»: se
    // escuchan acá, en toda la app, para que funcionen aunque la pantalla de juego no esté abierta.
    void Promise.all([import("@/lib/native/auth"), import("@/lib/native/shotPrompt")]).then(([auth, shot]) => {
      if (!alive) return;
      stops.push(auth.listenAuthReturn(), shot.listenShotPromptActions());
    });
    return () => {
      alive = false;
      stops.forEach((stop) => stop());
    };
  }, []);
  return null;
}
