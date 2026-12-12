import type { LatLng } from "@golps/core";
import type { Ref } from "react";

/**
 * Contrato del mapa de GolPS. Independiente del proveedor (Mapbox hoy, Google Maps mañana):
 * ningún componente fuera de `components/map/providers/*` conoce al proveedor.
 */
export type MarkerKind = "tee" | "green_front" | "green_center" | "green_back" | "player" | "pin";

export interface MapMarker {
  id: string;
  kind: MarkerKind;
  position: LatLng;
  draggable?: boolean;
  /** Texto corto dentro del marcador (por defecto según `kind`). */
  label?: string;
  /** Resaltado (p. ej. el punto seleccionado en el editor). */
  active?: boolean;
}

export interface MapLine {
  id: string;
  points: LatLng[];
  dashed?: boolean;
}

export interface MapCircle {
  id: string;
  center: LatLng;
  radiusM: number;
}

export type MapPadding = number | { top: number; right: number; bottom: number; left: number };

export interface GolfMapHandle {
  centerOn(position: LatLng, zoom?: number): void;
  fitPoints(points: LatLng[], opts?: { padding?: MapPadding; maxZoom?: number }): void;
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
  markers?: MapMarker[];
  lines?: MapLine[];
  circles?: MapCircle[];
  variant?: "satellite" | "streets";
  /** Margen para encuadres (initialFit y fitPoints), p. ej. para no quedar bajo barras superpuestas. */
  fitPadding?: MapPadding;
  /** Controles de zoom/brújula del proveedor (por defecto true). */
  showControls?: boolean;
  onMarkerDragEnd?: (id: string, position: LatLng) => void;
  onMapClick?: (position: LatLng) => void;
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
};
