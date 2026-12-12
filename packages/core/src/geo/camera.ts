import type { LatLng } from "../types";

/** Radio de la esfera Web Mercator (el de los mapas web), en metros. */
const R_WM = 6_378_137;
/** Mapbox GL / MapLibre usan teselas de 512 px: en zoom 0 el mundo mide 512 px. */
const TILE = 512;

export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Camera {
  center: LatLng;
  zoom: number;
  bearing: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Metros por píxel (en el terreno) para un zoom y una latitud. */
export function metersPerPixel(zoom: number, lat: number): number {
  return (2 * Math.PI * R_WM * Math.cos(rad(lat))) / (TILE * 2 ** zoom);
}

/**
 * Cámara que encuadra `points` con el mapa rotado `bearing` grados (la dirección `bearing`
 * queda hacia arriba de la pantalla). A diferencia de fitBounds, encuadra los puntos ya
 * rotados, sin el espacio vacío de una caja alineada al norte.
 */
export function fitRotated(
  points: ReadonlyArray<LatLng>,
  bearing: number,
  viewport: { width: number; height: number },
  padding: Padding,
  opts: { maxZoom?: number; minZoom?: number } = {},
): Camera | null {
  if (points.length === 0) return null;
  const { maxZoom = 18, minZoom = 1 } = opts;

  const lat0 = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const lng0 = points.reduce((s, p) => s + p.lng, 0) / points.length;
  const k = (Math.PI * R_WM) / 180; // metros por grado (latitud)
  const cosLat = Math.cos(rad(lat0));
  const θ = rad(bearing);
  const [s, c] = [Math.sin(θ), Math.cos(θ)];

  // Plano local (x = este, y = norte) → pantalla (r = derecha, u = arriba).
  let rMin = Infinity, rMax = -Infinity, uMin = Infinity, uMax = -Infinity;
  for (const p of points) {
    const x = (p.lng - lng0) * k * cosLat;
    const y = (p.lat - lat0) * k;
    const r = x * c - y * s;
    const u = x * s + y * c;
    rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
    uMin = Math.min(uMin, u); uMax = Math.max(uMax, u);
  }

  const availW = Math.max(1, viewport.width - padding.left - padding.right);
  const availH = Math.max(1, viewport.height - padding.top - padding.bottom);
  const mppNeeded = Math.max((rMax - rMin) / availW, (uMax - uMin) / availH);
  const zoomRaw = mppNeeded > 0 ? Math.log2((2 * Math.PI * R_WM * cosLat) / (TILE * mppNeeded)) : maxZoom;
  const zoom = Math.min(maxZoom, Math.max(minZoom, zoomRaw));
  const mpp = metersPerPixel(zoom, lat0);

  // El contenido va centrado en el área libre (descontando el padding), no en la pantalla.
  const rc = (rMin + rMax) / 2 - ((padding.left - padding.right) / 2) * mpp;
  const uc = (uMin + uMax) / 2 + ((padding.top - padding.bottom) / 2) * mpp;
  const x = rc * c + uc * s;
  const y = -rc * s + uc * c;
  return {
    center: { lat: lat0 + y / k, lng: lng0 + x / (k * cosLat) },
    zoom,
    bearing: ((bearing % 360) + 360) % 360,
  };
}

/** Rumbo para ver un hoyo "de abajo hacia arriba": del tee al green. */
export function holeBearing(from: LatLng | null | undefined, to: LatLng | null | undefined): number {
  if (!from || !to) return 0;
  const φ1 = rad(from.lat), φ2 = rad(to.lat), Δλ = rad(to.lng - from.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}
