import type { GeoFix } from "../types";

export type LocationErrorCode = "permission_denied" | "unavailable" | "timeout" | "unsupported";

export interface LocationError {
  code: LocationErrorCode;
  message?: string;
}

/**
 * Fuente de ubicación de la plataforma. La web usa navigator.geolocation;
 * React Native / watchOS / Wear OS implementan esta misma interfaz.
 */
export interface LocationSource {
  /** Empieza a escuchar. Devuelve una función para dejar de escuchar. */
  watch(onFix: (fix: GeoFix) => void, onError: (err: LocationError) => void): () => void;
}

/** Calidad de la señal para mostrar al jugador (verde / ámbar / rojo). */
export type AccuracyLevel = "good" | "fair" | "poor";

export function accuracyLevel(accuracyM: number): AccuracyLevel {
  if (accuracyM <= 8) return "good";
  if (accuracyM <= 20) return "fair";
  return "poor";
}
