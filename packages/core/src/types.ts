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

/** Puntos geográficos que definen un hoyo. */
export const HOLE_POINT_KINDS = ["tee", "green_front", "green_center", "green_back"] as const;
export type HolePointKind = (typeof HOLE_POINT_KINDS)[number];

export type HolePoints = Partial<Record<HolePointKind, LatLng | null>>;

export interface Hole {
  number: number;
  par: number;
  handicap: number | null;
  points: HolePoints;
}
