import type { LatLng } from "@golps/core";
import type { Ref } from "react";

/**
 * Contrato del mapa de GolPS. Independiente del proveedor (Mapbox hoy, Google Maps mañana):
 * ningún componente fuera de `components/map/providers/*` conoce al proveedor.
 */
export type MarkerKind =
  | "tee"
  | "green_front"
  | "green_center"
  | "green_back"
  | "player"
  | "pin"
  /** Vértice editable de un polígono. */
  | "vertex"
  /** Punto medio de un lado: al arrastrarlo se crea un vértice nuevo. */
  | "midpoint"
  /** Golpe marcado por el jugador (círculo con el número de golpe en `label`). */
  | "shot"
  /** Cartel de distancia sobre la línea de juego (texto en `label`, no captura toques). */
  | "distance";

export interface MapMarker {
  id: string;
  kind: MarkerKind;
  position: LatLng;
  draggable?: boolean;
  /** Texto corto dentro del marcador (por defecto según `kind`). */
  label?: string;
  /** Resaltado (p. ej. el punto seleccionado en el editor). */
  active?: boolean;
  /** Colores propios (p. ej. el tee de cada salida); por defecto según `kind`. */
  fill?: string;
  textColor?: string;
  /** "dot": punto chico de color centrado en la coordenada (en lugar de chinche). */
  variant?: "pin" | "dot";
}

export interface MapLine {
  id: string;
  points: LatLng[];
  dashed?: boolean;
  /** Puntitos (fuera de límite); distinto de `dashed` (rayas: línea de juego). */
  dotted?: boolean;
  /** Color de la línea (por defecto blanco). */
  color?: string;
}

export type PolygonKind = "green" | "bunker" | "water";

export interface MapPolygon {
  id: string;
  kind: PolygonKind;
  /** Anillo sin repetir el primer vértice. */
  points: LatLng[];
  /** Resaltado (p. ej. mientras se edita). */
  active?: boolean;
}

export interface MapCircle {
  id: string;
  center: LatLng;
  radiusM: number;
}

export type MapPadding = number | { top: number; right: number; bottom: number; left: number };

export interface GolfMapHandle {
  centerOn(position: LatLng, zoom?: number): void;
  /** Encuadra los puntos. `bearing` rota el mapa (por defecto mantiene la rotación actual). */
  fitPoints(points: LatLng[], opts?: { padding?: MapPadding; maxZoom?: number; bearing?: number; animate?: boolean }): void;
  /** Centro visible del mapa (para colocar puntos con la mira central). */
  getCenter(): LatLng | null;
}

export interface GolfMapProps {
  initialCenter: LatLng;
  initialZoom?: number;
  /** Encuadre inicial: si se pasa, tiene prioridad sobre center/zoom. */
  initialFit?: LatLng[];
  /** Rotación inicial en grados: esa dirección queda hacia arriba (0 = norte). */
  initialBearing?: number;
  /** Zoom máximo del encuadre inicial (por defecto 18). */
  fitMaxZoom?: number;
  markers?: MapMarker[];
  lines?: MapLine[];
  circles?: MapCircle[];
  polygons?: MapPolygon[];
  /** Mapa de calor: dónde se concentran estos puntos (p. ej. dónde caen los golpes). */
  heatPoints?: LatLng[];
  variant?: "satellite" | "streets";
  /** Margen para encuadres (initialFit y fitPoints), p. ej. para no quedar bajo barras superpuestas. */
  fitPadding?: MapPadding;
  /** Controles de zoom/brújula del proveedor (por defecto true). */
  showControls?: boolean;
  /** false = mapa fijo: no se puede arrastrar, hacer zoom ni tocar (por defecto true). */
  interactive?: boolean;
  /** Créditos del proveedor en versión compacta (ícono ⓘ), para mapas chicos. */
  compactAttribution?: boolean;
  /** Sube los controles inferiores (créditos) para que no queden bajo barras superpuestas (px). */
  bottomInset?: number;
  /** Esquina de los créditos del proveedor (por defecto abajo a la derecha). */
  attributionPosition?: "bottom-right" | "bottom-left";
  onMarkerDragEnd?: (id: string, position: LatLng) => void;
  onMapClick?: (position: LatLng) => void;
  onMarkerClick?: (id: string) => void;
  /** Centro visible del mapa, al cargar y mientras se mueve (p. ej. para medir hasta una mira). */
  onCenterChange?: (center: LatLng) => void;
  className?: string;
  ref?: Ref<GolfMapHandle>;
}

/** Estilo de marcadores compartido por todas las implementaciones. */
export const MARKER_STYLE: Record<MarkerKind, { bg: string; fg: string; text: string }> = {
  tee: { bg: "#1d4ed8", fg: "#ffffff", text: "T" },
  green_front: { bg: "#facc15", fg: "#000000", text: "E" },
  green_center: { bg: "#ffffff", fg: "#000000", text: "C" },
  green_back: { bg: "#dc2626", fg: "#ffffff", text: "F" },
  player: { bg: "#2563eb", fg: "#ffffff", text: "" },
  pin: { bg: "#16a34a", fg: "#ffffff", text: "●" },
  vertex: { bg: "#ffffff", fg: "#000000", text: "" },
  midpoint: { bg: "rgba(255,255,255,.55)", fg: "#000000", text: "" },
  shot: { bg: "#ffcd00", fg: "#0b2a1e", text: "" },
  distance: { bg: "rgba(11,42,30,.88)", fg: "#ffffff", text: "" },
};

/** Colores de polígonos por tipo (compartidos por todas las implementaciones). */
export const POLYGON_STYLE: Record<PolygonKind, { fill: string; line: string }> = {
  green: { fill: "#22c55e", line: "#dcfce7" },
  bunker: { fill: "#fde68a", line: "#fef3c7" },
  water: { fill: "#38bdf8", line: "#e0f2fe" },
};
