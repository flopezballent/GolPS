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

/** Precisión a partir de la cual se avisa (las distancias pueden variar varios metros). */
export const WEAK_ACCURACY_M = 20;
/** Tiempo que el GPS suele necesitar para afinar al arrancar (o al volver de pantalla bloqueada). */
export const GPS_WARMUP_MS = 45_000;
/** Sin lecturas nuevas por más de esto, la ubicación se considera desactualizada (algunos teléfonos casi no mandan lecturas si el jugador está quieto: margen amplio). */
export const GPS_STALE_MS = 60_000;

/**
 * Aviso sutil sobre la ubicación:
 * - "stale": no llegan lecturas nuevas (hay que esperar que se actualice).
 * - "warming": el GPS está arrancando y todavía es impreciso (mejora solo en unos segundos).
 * - "weak": sigue impreciso pasado ese margen.
 * null: todo bien (o todavía no hay ninguna lectura: eso ya lo muestra otra parte).
 */
export type GpsNotice = { kind: "stale" } | { kind: "warming" | "weak"; accuracyM: number };

export function gpsNotice(fix: GeoFix | null, now: number, warmingSince: number): GpsNotice | null {
  if (!fix) return null;
  if (now - fix.timestamp > GPS_STALE_MS) return { kind: "stale" };
  if (fix.accuracyM <= WEAK_ACCURACY_M) return null;
  const accuracyM = Math.round(fix.accuracyM);
  return now - warmingSince < GPS_WARMUP_MS ? { kind: "warming", accuracyM } : { kind: "weak", accuracyM };
}
