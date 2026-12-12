/** Coordenada WGS84 estándar, independiente del proveedor de mapas. */
export interface LatLng {
  lat: number;
  lng: number;
}

/** Lectura de GPS tal como la entrega cualquier plataforma (web, RN, reloj). */
export interface GeoFix extends LatLng {
  /** Radio de precisión horizontal en metros (68 % de confianza). */
  accuracyM: number;
  /** Epoch en milisegundos. */
  timestamp: number;
}

export type DistanceUnit = "yd" | "m";

/** Partes de un hoyo que se cargan en el editor. */
export const HOLE_PARTS = ["tee", "green"] as const;
export type HolePart = (typeof HOLE_PARTS)[number];

export interface Hole {
  number: number;
  par: number;
  handicap: number | null;
  tee: LatLng | null;
  /** Polígono del green (vértices sin repetir el primero), o null si no está cargado. */
  green: LatLng[] | null;
}
