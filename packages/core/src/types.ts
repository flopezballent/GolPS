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

/** Salidas (tees) por color: Negras, Azules, Blancas, Rojas. */
export const TEE_COLORS = ["black", "blue", "white", "red"] as const;
export type TeeColor = (typeof TEE_COLORS)[number];

/** Partes de un hoyo que se cargan en el editor. */
export const HOLE_PARTS = ["tee", "green"] as const;
export type HolePart = (typeof HOLE_PARTS)[number];

export interface Hole {
  number: number;
  par: number;
  handicap: number | null;
  /** Salida principal (la primera cargada entre Blancas, Azules, Negras, Rojas). */
  tee: LatLng | null;
  /** Salidas por color (opcional: rondas guardadas antes no las tienen). */
  tees?: Partial<Record<TeeColor, LatLng>>;
  /** Consejos del club para jugar el hoyo (texto libre). */
  tips?: string | null;
  /** Polígono del green (vértices sin repetir el primero), o null si no está cargado. */
  green: LatLng[] | null;
}

/**
 * Elementos de la cancha (capa común a todos los hoyos). Cada tipo tiene una forma:
 * fuera de límite = línea; bunker y agua = polígono; árbol y marca = punto.
 */
export const FEATURE_KINDS = ["ob", "bunker", "water", "tree", "marker"] as const;
export type FeatureKind = (typeof FEATURE_KINDS)[number];
export type FeatureShape = "line" | "polygon" | "point";
export const FEATURE_SHAPE: Record<FeatureKind, FeatureShape> = {
  ob: "line",
  bunker: "polygon",
  water: "polygon",
  tree: "point",
  marker: "point",
};

export interface CourseFeature {
  id?: string;
  kind: FeatureKind;
  name?: string | null;
  /** Línea: 2+ puntos · polígono: 3+ vértices (sin repetir el primero) · punto: 1. */
  coords: LatLng[];
}

/** Puntos mínimos para que un elemento sea válido según su forma. */
export function minPoints(kind: FeatureKind): number {
  const shape = FEATURE_SHAPE[kind];
  return shape === "line" ? 2 : shape === "polygon" ? 3 : 1;
}

