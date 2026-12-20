import { haversineMeters } from "../geo/distance";
import type { GeoFix, LatLng } from "../types";

/**
 * Detección de «se detuvo a pegar»: el jugador caminó (se alejó del último lugar donde estuvo
 * parado) y después quedó quieto unos segundos. Pura y sin timers: se alimenta con cada lectura
 * del GPS y devuelve el estado nuevo y, a veces, un evento.
 *
 *   caminando ──(quieto STILL_MS cerca del mismo punto)──▶ «stopped» ──(se aleja STILL_MOVE_M)──▶ «moved»
 *
 * Después de «stopped» no vuelve a avisar hasta que el jugador se aleje de nuevo: un aviso por parada.
 */

/** Distancia mínima recorrida desde la última parada para volver a avisar. */
export const STILL_MOVE_M = 5; // PRUEBAS EN CASA: volver a 20 para la cancha
/** Radio en el que tienen que caer las lecturas para considerarlo quieto (ruido del GPS parado). */
export const STILL_RADIUS_M = 7;
/** Tiempo quieto para avisar (preparar un golpe lleva bastante más: 20-40 s). */
export const STILL_MS = 12_000;
/** Lecturas más imprecisas que esto no cuentan (moverían el punto sin que el jugador se mueva). */
export const STILL_MAX_ACCURACY_M = 20;

export interface StillnessState {
  /** Última parada (o último golpe marcado): hay que alejarse de acá para volver a avisar. */
  anchor: LatLng | null;
  /** Ya se alejó lo suficiente del anchor: la próxima parada avisa. */
  armed: boolean;
  /** Lecturas recientes que caen todas cerca de la última (posible parada en curso). */
  recent: GeoFix[];
}

export type StillnessEvent =
  /** Se detuvo: `at` es el promedio de las lecturas mientras estuvo quieto. */
  | { kind: "stopped"; at: GeoFix }
  /** Volvió a caminar después de una parada (p. ej. para retirar un aviso que quedó sin responder). */
  | { kind: "moved" };

export const STILLNESS_INITIAL: StillnessState = { anchor: null, armed: false, recent: [] };

export function stillnessStep(state: StillnessState, fix: GeoFix): { state: StillnessState; event: StillnessEvent | null } {
  if (!(fix.accuracyM <= STILL_MAX_ACCURACY_M)) return { state, event: null };
  if (!state.anchor) return { state: { anchor: { lat: fix.lat, lng: fix.lng }, armed: false, recent: [] }, event: null };

  if (!state.armed) {
    if (haversineMeters(state.anchor, fix) < STILL_MOVE_M) return { state, event: null };
    return { state: { anchor: state.anchor, armed: true, recent: [fix] }, event: { kind: "moved" } };
  }

  // Quedarse solo con la cola de lecturas que están todas cerca de la última.
  const recent = [...state.recent, fix];
  let start = 0;
  for (let i = recent.length - 2; i >= 0; i--) {
    if (haversineMeters(recent[i]!, fix) > STILL_RADIUS_M) {
      start = i + 1;
      break;
    }
  }
  const still = recent.slice(start);
  // El reloj arranca recién cuando está bien cerca (no mientras se acerca caminando a la pelota).
  const since = still.find((f) => haversineMeters(f, fix) <= STILL_RADIUS_M / 2) ?? fix;
  if (fix.timestamp - since.timestamp < STILL_MS) return { state: { ...state, recent: still }, event: null };

  const at = averageFix(still);
  return { state: { anchor: { lat: at.lat, lng: at.lng }, armed: false, recent: [] }, event: { kind: "stopped", at } };
}

/** Se marcó un golpe a mano (o desde el aviso): la próxima parada cuenta desde acá. */
export function stillnessReset(at: LatLng): StillnessState {
  return { anchor: { lat: at.lat, lng: at.lng }, armed: false, recent: [] };
}

function averageFix(fixes: GeoFix[]): GeoFix {
  const n = fixes.length;
  const sum = fixes.reduce((a, f) => ({ lat: a.lat + f.lat, lng: a.lng + f.lng, acc: a.acc + f.accuracyM }), { lat: 0, lng: 0, acc: 0 });
  return { lat: sum.lat / n, lng: sum.lng / n, accuracyM: sum.acc / n, timestamp: fixes[n - 1]!.timestamp };
}
