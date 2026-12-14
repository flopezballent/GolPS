import { haversineMeters } from "../geo/distance";
import type { LatLng } from "../types";

/**
 * Más allá de esta distancia del tee, una primera marca no puede ser la salida: el jugador se
 * olvidó de marcarla. Los tees son grandes, el punto cargado por el club es aproximado y el
 * GPS del teléfono suma error: por debajo de esto, la primera marca ES la salida.
 */
export const FORGOT_TEE_M = 60;

/**
 * Puntos desde los que se pegó cada golpe del hoyo, en orden. La primera marca es el golpe 1;
 * solo se agrega el tee adelante cuando claramente faltó marcar la salida: hay menos marcas que
 * golpes sin contar putts (si se conoce) y la primera marca está lejos del tee.
 */
export function shotStartPoints(tee: LatLng | null, shots: LatLng[], fullShots?: number): LatLng[] {
  const first = shots[0];
  if (!tee || !first) return shots;
  const allMarked = fullShots != null && shots.length >= fullShots;
  const forgotTee = !allMarked && haversineMeters(tee, first) > FORGOT_TEE_M;
  return forgotTee ? [tee, ...shots] : shots;
}
