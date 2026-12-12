import type { LatLng } from "../types";
import { haversineMeters } from "./distance";

/**
 * Polígono como anillo de vértices (sin repetir el primero al final).
 * Los cálculos geométricos se hacen en un plano local (equirectangular) centrado en el
 * polígono: a escala de un green (decenas de metros) el error es despreciable.
 */
export type Ring = ReadonlyArray<LatLng>;

const M_PER_DEG = 111_319.49;

interface XY {
  x: number;
  y: number;
}

function frame(origin: LatLng) {
  const kx = M_PER_DEG * Math.cos((origin.lat * Math.PI) / 180);
  return {
    to: (p: LatLng): XY => ({ x: (p.lng - origin.lng) * kx, y: (p.lat - origin.lat) * M_PER_DEG }),
    from: (q: XY): LatLng => ({ lat: origin.lat + q.y / M_PER_DEG, lng: origin.lng + q.x / kx }),
  };
}

function signedArea(pts: XY[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!, q = pts[(i + 1) % pts.length]!;
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

/** Área en m². */
export function polygonAreaM2(ring: Ring): number {
  if (ring.length < 3) return 0;
  const f = frame(ring[0]!);
  return Math.abs(signedArea(ring.map(f.to)));
}

/** Centroide de área (el "centro del green"). Si el área es ~0, el promedio de vértices. */
export function polygonCentroid(ring: Ring): LatLng | null {
  if (ring.length === 0) return null;
  const f = frame(ring[0]!);
  const pts = ring.map(f.to);
  const a = signedArea(pts);
  if (ring.length < 3 || Math.abs(a) < 1e-6) {
    const m = pts.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y }), { x: 0, y: 0 });
    return f.from({ x: m.x / pts.length, y: m.y / pts.length });
  }
  let cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!, q = pts[(i + 1) % pts.length]!;
    const cross = p.x * q.y - q.x * p.y;
    cx += (p.x + q.x) * cross;
    cy += (p.y + q.y) * cross;
  }
  return f.from({ x: cx / (6 * a), y: cy / (6 * a) });
}

/** ¿El punto está dentro del polígono? (ray casting) */
export function pointInPolygon(p: LatLng, ring: Ring): boolean {
  if (ring.length < 3) return false;
  const f = frame(ring[0]!);
  const q = f.to(p);
  const pts = ring.map(f.to);
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]!, b = pts[j]!;
    if (a.y > q.y !== b.y > q.y && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export interface PointAtDistance {
  point: LatLng;
  distanceM: number;
}

/** Punto del borde más cercano a `p` (proyección sobre cada lado). */
export function nearestPointOnRing(p: LatLng, ring: Ring): PointAtDistance | null {
  if (ring.length === 0) return null;
  const f = frame(ring[0]!);
  const q = f.to(p);
  const pts = ring.map(f.to);
  let best: XY = pts[0]!, bestD = Infinity;
  const n = pts.length;
  for (let i = 0; i < (n === 1 ? 1 : n); i++) {
    const a = pts[i]!, b = pts[(i + 1) % n]!;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / len2));
    const c = { x: a.x + t * dx, y: a.y + t * dy };
    const d = (c.x - q.x) ** 2 + (c.y - q.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  const point = f.from(best);
  return { point, distanceM: haversineMeters(p, point) };
}

/** Punto del polígono más lejano a `p`: siempre es un vértice. */
export function farthestPointOnRing(p: LatLng, ring: Ring): PointAtDistance | null {
  let best: PointAtDistance | null = null;
  for (const v of ring) {
    const d = haversineMeters(p, v);
    if (!best || d > best.distanceM) best = { point: v, distanceM: d };
  }
  return best;
}

export interface GreenDistances {
  /** Donde la línea de juego entra al green (0 m si estás sobre el green). */
  front: PointAtDistance;
  /** Centroide del green. */
  center: PointAtDistance;
  /** Donde la línea de juego sale del green. */
  back: PointAtDistance;
  onGreen: boolean;
  /** "line": sobre la línea jugador→centro (como Garmin); "fallback": más cercano/más lejano. */
  method: "line" | "fallback";
}

/**
 * Intersecciones de la semirrecta desde `p` en dirección a `toward` con el borde del polígono.
 * Devuelve las distancias (en metros, sobre la semirrecta) ordenadas de menor a mayor.
 */
function rayHits(p: LatLng, toward: LatLng, ring: Ring): { t: number; point: LatLng }[] {
  const f = frame(ring[0]!);
  const o = f.to(p);
  const c = f.to(toward);
  const len = Math.hypot(c.x - o.x, c.y - o.y);
  // A menos de 1 m del centro la dirección "hacia el centro" es ruido: no hay línea de juego.
  if (len < 1) return [];
  const d = { x: (c.x - o.x) / len, y: (c.y - o.y) / len };
  const pts = ring.map(f.to);
  const hits: { t: number; point: LatLng }[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
    const e = { x: b.x - a.x, y: b.y - a.y };
    const denom = d.x * e.y - d.y * e.x;
    if (Math.abs(denom) < 1e-12) continue; // lado paralelo a la línea
    const w = { x: a.x - o.x, y: a.y - o.y };
    const t = (w.x * e.y - w.y * e.x) / denom; // sobre la semirrecta
    const s = (w.x * d.y - w.y * d.x) / denom; // sobre el lado [0, 1]
    if (t >= 0 && s >= 0 && s <= 1) hits.push({ t, point: f.from({ x: o.x + t * d.x, y: o.y + t * d.y }) });
  }
  return hits.sort((x, y) => x.t - y.t);
}

/**
 * Distancias de juego a un green poligonal, como los GPS de golf (Garmin): entrada y fondo
 * son donde la línea del jugador al centro del green entra y sale del green.
 */
export function greenDistances(p: LatLng, ring: Ring): GreenDistances | null {
  if (ring.length < 3) return null;
  const centroid = polygonCentroid(ring)!;
  const onGreen = pointInPolygon(p, ring);
  const center = { point: centroid, distanceM: haversineMeters(p, centroid) };
  const hits = rayHits(p, centroid, ring);

  if (hits.length > 0 && (onGreen || hits.length >= 2)) {
    const first = hits[0]!, last = hits[hits.length - 1]!;
    return {
      front: onGreen ? { point: p, distanceM: 0 } : { point: first.point, distanceM: haversineMeters(p, first.point) },
      center,
      back: { point: last.point, distanceM: haversineMeters(p, last.point) },
      onGreen,
      method: "line",
    };
  }

  // Respaldo (p. ej. green en medialuna con el centroide afuera, o parado justo en el centro).
  return {
    front: onGreen ? { point: p, distanceM: 0 } : nearestPointOnRing(p, ring)!,
    center,
    back: farthestPointOnRing(p, ring)!,
    onGreen,
    method: "fallback",
  };
}

export type RingProblem = "too_few_points" | "self_intersecting" | "too_small" | "too_large" | "too_long";

/** Límites razonables de un green: ~50 m² a ~3000 m², y no más de 90 m de punta a punta. */
export const GREEN_MIN_M2 = 50;
export const GREEN_MAX_M2 = 3000;
export const GREEN_MAX_SPAN_M = 90;

function segmentsCross(a: XY, b: XY, c: XY, d: XY): boolean {
  const o = (p: XY, q: XY, r: XY) => Math.sign((q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b) && o(a, b, c) !== 0 && o(a, b, d) !== 0;
}

/** Valida un polígono de green. null = válido. */
export function ringProblem(
  ring: Ring,
  limits = { minM2: GREEN_MIN_M2, maxM2: GREEN_MAX_M2, maxSpanM: GREEN_MAX_SPAN_M },
): RingProblem | null {
  if (ring.length < 3) return "too_few_points";
  const f = frame(ring[0]!);
  const pts = ring.map(f.to);
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      // lados adyacentes comparten un vértice: no cuentan
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (segmentsCross(pts[i]!, pts[(i + 1) % n]!, pts[j]!, pts[(j + 1) % n]!)) return "self_intersecting";
    }
  }
  // Un vértice "perdido" lejos (p. ej. agregado con el mapa alejado) deja un green finito y
  // larguísimo con poca área: se detecta por la distancia máxima entre vértices.
  let span = 0;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) span = Math.max(span, Math.hypot(pts[i]!.x - pts[j]!.x, pts[i]!.y - pts[j]!.y));
  if (span > limits.maxSpanM) return "too_long";
  const area = Math.abs(signedArea(pts));
  if (area < limits.minM2) return "too_small";
  if (area > limits.maxM2) return "too_large";
  return null;
}

/** Inserta un vértice después del índice `afterIndex` (para los "puntos medio" del editor). */
export function insertVertex(ring: Ring, afterIndex: number, p: LatLng): LatLng[] {
  const out = [...ring];
  out.splice(afterIndex + 1, 0, p);
  return out;
}

/** Puntos medios de cada lado (para agregar vértices arrastrándolos). */
export function edgeMidpoints(ring: Ring): LatLng[] {
  if (ring.length < 2) return [];
  const n = ring.length;
  const count = n === 2 ? 1 : n;
  return Array.from({ length: count }, (_, i) => {
    const a = ring[i]!, b = ring[(i + 1) % n]!;
    return { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
  });
}
