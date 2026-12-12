import type { LatLng } from "../types";

export interface Bounds {
  sw: LatLng;
  ne: LatLng;
}

/** Caja que contiene todos los puntos (ignora null/undefined). null si no hay puntos. */
export function boundsOf(points: ReadonlyArray<LatLng | null | undefined>): Bounds | null {
  const valid = points.filter((p): p is LatLng => p != null);
  if (valid.length === 0) return null;
  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (const p of valid) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  }
  return { sw: { lat: minLat, lng: minLng }, ne: { lat: maxLat, lng: maxLng } };
}

export function centerOf(points: ReadonlyArray<LatLng | null | undefined>): LatLng | null {
  const b = boundsOf(points);
  if (!b) return null;
  return { lat: (b.sw.lat + b.ne.lat) / 2, lng: (b.sw.lng + b.ne.lng) / 2 };
}
