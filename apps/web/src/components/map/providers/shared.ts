// Utilidades compartidas por las implementaciones de GolfMap (sin dependencia de ningún SDK).
import type { FeatureCollection } from "geojson";
import { destinationPoint, type LatLng } from "@golps/core";
import { MARKER_STYLE, POLYGON_STYLE, type MapCircle, type MapLine, type MapMarker, type MapPolygon } from "../types";

export const toLngLat = (p: LatLng): [number, number] => [p.lng, p.lat];

export function linesGeoJSON(lines: MapLine[] = []): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: lines.map((l) => ({
      type: "Feature",
      properties: { id: l.id, dashed: !!l.dashed && !l.dotted, dotted: !!l.dotted, color: l.color ?? "#ffffff" },
      geometry: { type: "LineString", coordinates: l.points.map(toLngLat) },
    })),
  };
}

export function polygonsGeoJSON(polygons: MapPolygon[] = []): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: polygons
      .filter((p) => p.points.length >= 3)
      .map((p) => ({
        type: "Feature",
        properties: {
          id: p.id,
          fill: POLYGON_STYLE[p.kind].fill,
          line: p.active ? "#22d3ee" : POLYGON_STYLE[p.kind].line,
          width: p.active ? 3 : 2,
        },
        geometry: { type: "Polygon", coordinates: [[...p.points, p.points[0]!].map(toLngLat)] },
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

export function heatGeoJSON(points: LatLng[] = []): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: points.map((p) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: toLngLat(p) } })),
  };
}

/** Dónde se ancla el elemento respecto de la coordenada. */
export type MarkerAnchor = "center" | "bottom";

export function markerAnchor(m: Pick<MapMarker, "kind" | "variant">): MarkerAnchor {
  return m.variant === "dot" || m.kind === "player" || m.kind === "vertex" || m.kind === "midpoint" || m.kind === "shot" || m.kind === "distance" ? "center" : "bottom";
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

  if (m.variant === "dot") {
    // Punto chico de color (p. ej. entrada/centro/fondo del green en el mapa del jugador).
    el.innerHTML = "";
    Object.assign(el.style, {
      // Chico a propósito: entrada, centro y fondo suelen estar a pocos metros y no deben pisarse.
      width: "9px",
      height: "9px",
      borderRadius: "9999px",
      background: s.bg,
      border: "1.5px solid #000",
      boxShadow: "0 0 0 1px #fff, 0 1px 3px rgba(0,0,0,.6)",
      filter: "none",
      display: "block",
    } satisfies Partial<CSSStyleDeclaration>);
    return;
  }

  if (m.kind === "vertex" || m.kind === "midpoint") {
    // Vértices: círculos chicos centrados en el punto exacto; el área táctil es mayor que el dibujo.
    const isMid = m.kind === "midpoint";
    const dot = isMid ? 12 : m.active ? 20 : 16;
    el.innerHTML = `<span style="display:block;width:${dot}px;height:${dot}px;border-radius:9999px;background:${s.bg};border:${isMid ? 1.5 : 2.5}px solid ${m.active ? "#22d3ee" : "#000"};box-shadow:0 1px 3px rgba(0,0,0,.6)"></span>`;
    Object.assign(el.style, {
      width: "36px",
      height: "36px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "transparent",
      border: "none",
      boxShadow: "none",
      filter: "none",
    } satisfies Partial<CSSStyleDeclaration>);
    return;
  }

  if (m.kind === "shot") {
    // Golpe marcado: círculo dorado con el número de golpe, centrado en la posición.
    el.textContent = m.label ?? "";
    Object.assign(el.style, {
      width: "20px",
      height: "20px",
      borderRadius: "9999px",
      background: s.bg,
      color: s.fg,
      border: "2px solid #0b2a1e",
      boxShadow: "0 1px 4px rgba(0,0,0,.6)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      font: "800 11px/1 system-ui, sans-serif",
      filter: "none",
    } satisfies Partial<CSSStyleDeclaration>);
    return;
  }

  if (m.kind === "distance") {
    // Distancia de un tramo de la línea de juego: cartel oscuro con número grande.
    el.textContent = m.label ?? "";
    Object.assign(el.style, {
      padding: "3px 10px",
      borderRadius: "9999px",
      background: s.bg,
      color: s.fg,
      border: "1px solid rgba(255,255,255,.25)",
      boxShadow: "0 1px 6px rgba(0,0,0,.55)",
      font: "800 20px/1.15 system-ui, sans-serif",
      fontVariantNumeric: "tabular-nums",
      whiteSpace: "nowrap",
      pointerEvents: "none",
      filter: "none",
    } satisfies Partial<CSSStyleDeclaration>);
    return;
  }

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
      fill="${m.fill ?? s.bg}" stroke="${stroke}" stroke-width="${strokeW}" stroke-linejoin="round"/>
    <text x="13" y="17.5" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" font-weight="800" fill="${m.textColor ?? s.fg}">${text}</text>
  </svg>`;
}

/** Capas de GolPS (polígonos, círculos de precisión, líneas), compatibles con Mapbox/MapLibre. */
export const OVERLAY_LAYERS = [
  { id: "golps-polygons-fill", type: "fill", source: "golps-polygons", paint: { "fill-color": ["get", "fill"], "fill-opacity": 0.35 } },
  {
    id: "golps-polygons-line",
    type: "line",
    source: "golps-polygons",
    paint: { "line-color": ["get", "line"], "line-width": ["get", "width"] },
  },
  {
    // Mapa de calor: el radio crece con el zoom para que cubra unos ~15 m en el terreno.
    id: "golps-heat",
    type: "heatmap",
    source: "golps-heat",
    paint: {
      "heatmap-radius": ["interpolate", ["exponential", 2], ["zoom"], 14, 6, 16, 18, 18, 60, 20, 200],
      "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 14, 0.6, 18, 1.2],
      "heatmap-opacity": 0.8,
      "heatmap-color": [
        "interpolate",
        ["linear"],
        ["heatmap-density"],
        0, "rgba(0,0,0,0)",
        0.15, "rgba(56,189,248,.55)",
        0.4, "#22c55e",
        0.65, "#facc15",
        0.85, "#f97316",
        1, "#dc2626",
      ],
    },
  },
  { id: "golps-circles-fill", type: "fill", source: "golps-circles", paint: { "fill-color": "#3b82f6", "fill-opacity": 0.18 } },
  { id: "golps-circles-line", type: "line", source: "golps-circles", paint: { "line-color": "#93c5fd", "line-width": 1.5 } },
  {
    id: "golps-lines-solid",
    type: "line",
    source: "golps-lines",
    filter: ["all", ["!", ["get", "dashed"]], ["!", ["get", "dotted"]]],
    layout: { "line-cap": "round" },
    paint: { "line-color": ["get", "color"], "line-width": 2.5, "line-opacity": 0.9 },
  },
  {
    id: "golps-lines-dashed",
    type: "line",
    source: "golps-lines",
    filter: ["get", "dashed"],
    paint: { "line-color": ["get", "color"], "line-width": 2.5, "line-opacity": 0.85, "line-dasharray": [2, 2] },
  },
  {
    // Fuera de límite: puntitos blancos con borde oscuro (se ven sobre cualquier imagen).
    id: "golps-lines-dotted-casing",
    type: "line",
    source: "golps-lines",
    filter: ["get", "dotted"],
    layout: { "line-cap": "round" },
    paint: { "line-color": "#0b2a1e", "line-width": 6, "line-opacity": 0.55, "line-dasharray": [0, 1.6] },
  },
  {
    id: "golps-lines-dotted",
    type: "line",
    source: "golps-lines",
    filter: ["get", "dotted"],
    layout: { "line-cap": "round" },
    paint: { "line-color": ["get", "color"], "line-width": 3.5, "line-dasharray": [0, 2.75] },
  },
] as const;
