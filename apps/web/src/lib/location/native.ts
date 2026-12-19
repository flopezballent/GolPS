import { registerPlugin } from "@capacitor/core";
import type { BackgroundGeolocationPlugin } from "@capacitor-community/background-geolocation";
import type { GeoFix, LocationSource } from "@golps/core";

// Ubicación en la app nativa de iPhone (solo se importa dentro de la app; ver useLocation).
const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>("BackgroundGeolocation");

/**
 * Fuente de ubicación nativa. Con `background: true` sigue recibiendo lecturas con la app en
 * segundo plano y el teléfono bloqueado (iOS muestra el indicador azul y pide el permiso
 * «Siempre»). Al dejar de escuchar se apaga el GPS: así se cuida la batería al terminar la ronda.
 */
export function nativeLocationSource(background: boolean): LocationSource {
  return {
    watch(onFix, onError) {
      let id: string | null = null;
      let stopped = false;
      void BackgroundGeolocation.addWatcher(
        {
          // Definir este texto es lo que activa el modo segundo plano.
          ...(background ? { backgroundMessage: "GolPS está siguiendo tu ronda.", backgroundTitle: "Ronda en curso" } : {}),
          requestPermissions: true,
          stale: false,
          // Cada lectura nueva (sin mínimo de metros): el aviso de golpe necesita saber si estás quieto.
          distanceFilter: 0,
        },
        (loc, err) => {
          if (err) {
            onError({ code: err.code === "NOT_AUTHORIZED" ? "permission_denied" : "unavailable", message: err.message });
            return;
          }
          if (!loc) return;
          const fix: GeoFix = { lat: loc.latitude, lng: loc.longitude, accuracyM: loc.accuracy, timestamp: loc.time ?? Date.now() };
          onFix(fix);
        },
      ).then((watcherId) => {
        id = watcherId;
        if (stopped) void BackgroundGeolocation.removeWatcher({ id: watcherId });
      });
      return () => {
        stopped = true;
        if (id) void BackgroundGeolocation.removeWatcher({ id });
      };
    },
  };
}

/** Abre los Ajustes de la app (p. ej. si el jugador negó el permiso de ubicación). */
export function openLocationSettings(): Promise<void> {
  return BackgroundGeolocation.openSettings();
}
