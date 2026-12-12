// Utilidades compartidas por las implementaciones de GolfMap (sin dependencia de ningún SDK).
import type { FeatureCollection } from "geojson";
import { destinationPoint, type LatLng } from "@golps/core";
import { MARKER_STYLE, type MapCircle, type MapLine, type MapMarker } from "../types";

export const toLngLat = (p: LatLng): [number, number] => [p.lng, p.lat];

export function linesGeoJSON(lines: MapLine[] = []): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: lines.map((l) => ({
      type: "Feature",
      properties: { id: l.id, dashed: !!l.dashed },
      geometry: { type: "LineString", coordinates: l.points.map(toLngLat) },
    })),
  };
}

export function circlesGeoJSON(circles: MapCircle[] = []): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: circles.map((c) => {
      const ring = Array.from({ length: 49 }, (_, i) => toLngLat(destinationPoint(c.center, (i * 360) / 48, c.radiusM)));
      return { type: "Feature", properties: { id: c.id }, geometry: { type: "Polygon", coordinates: [ring] } };
    }),
  };
}

/** Dónde se ancla el elemento respecto de la coordenada. */
export type MarkerAnchor = "center" | "bottom";

export function markerAnchor(m: Pick<MapMarker, "kind">): MarkerAnchor {
  return m.kind === "player" ? "center" : "bottom";
}

const PIN_W = 26;
const PIN_H = 38;

/**
 * Aplica el estilo al elemento del marcador. Importante: NO reemplazar `className`,
 * el SDK agrega sus propias clases (posicionamiento absoluto); si se pisan, los
 * marcadores quedan en el flujo del DOM y se desplazan al hacer zoom.
 */
export function styleMarkerEl(el: HTMLElement, m: MapMarker) {
  const s = MARKER_STYLE[m.kind];
  el.classList.add("golfmap-marker");
  el.style.cursor = m.draggable ? "grab" : "default";
  el.style.touchAction = "none";

  if (m.kind === "player") {
    // Punto azul (centro = posición).
    el.innerHTML = "";
    Object.assign(el.style, {
      width: "20px",
      height: "20px",
      borderRadius: "9999px",
      background: s.bg,
      border: "3px solid #ffffff",
      boxShadow: "0 0 0 2px rgba(37,99,235,.5), 0 1px 6px rgba(0,0,0,.6)",
    } satisfies Partial<CSSStyleDeclaration>);
    return;
  }

  // Chinche: la punta inferior marca la coordenada exacta (anchor "bottom").
  const stroke = m.active ? "#22d3ee" : "#000000";
  const strokeW = m.active ? 3 : 2;
  const text = m.label ?? s.text;
  Object.assign(el.style, {
    width: `${PIN_W}px`,
    height: `${PIN_H}px`,
    filter: "drop-shadow(0 1px 2px rgba(0,0,0,.7))",
  } satisfies Partial<CSSStyleDeclaration>);
  el.innerHTML = `<svg width="${PIN_W}" height="${PIN_H}" viewBox="0 0 ${PIN_W} ${PIN_H}" style="overflow:visible;display:block">
    <path d="M13 ${PIN_H} C13 ${PIN_H} 2 23 2 13 A11 11 0 1 1 24 13 C24 23 13 ${PIN_H} 13 ${PIN_H} Z"
      fill="${s.bg}" stroke="${stroke}" stroke-width="${strokeW}" stroke-linejoin="round"/>
    <text x="13" y="17.5" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" font-weight="800" fill="${s.fg}">${text}</text>
  </svg>`;
}

/** Capas de GolPS (círculos de precisión + líneas), en formato de estilo compatible Mapbox/MapLibre. */
export const OVERLAY_LAYERS = [
  { id: "golps-circles-fill", type: "fill", source: "golps-circles", paint: { "fill-color": "#3b82f6", "fill-opacity": 0.18 } },
  { id: "golps-circles-line", type: "line", source: "golps-circles", paint: { "line-color": "#93c5fd", "line-width": 1.5 } },
  {
    id: "golps-lines-solid",
    type: "line",
    source: "golps-lines",
    filter: ["!", ["get", "dashed"]],
    layout: { "line-cap": "round" },
    paint: { "line-color": "#ffffff", "line-width": 2.5, "line-opacity": 0.85 },
  },
  {
    id: "golps-lines-dashed",
    type: "line",
    source: "golps-lines",
    filter: ["get", "dashed"],
    paint: { "line-color": "#ffffff", "line-width": 2.5, "line-opacity": 0.85, "line-dasharray": [2, 2] },
  },
] as const;
