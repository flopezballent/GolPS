import { FEATURE_SHAPE, type CourseFeature } from "@golps/core";
import type { MapLine, MapPolygon } from "./types";

export const NO_FEATURES: CourseFeature[] = [];

/**
 * Capa de elementos de la cancha para cualquier mapa: fuera de límite como puntitos blancos,
 * bunkers y agua como polígonos (colores de POLYGON_STYLE). Los puntos llegan más adelante.
 */
export function featureLayers(features: CourseFeature[] = NO_FEATURES): { lines: MapLine[]; polygons: MapPolygon[] } {
  const lines: MapLine[] = [];
  const polygons: MapPolygon[] = [];
  features.forEach((f, i) => {
    const id = `feature-${f.id ?? i}`;
    const shape = FEATURE_SHAPE[f.kind];
    if (shape === "line" && f.coords.length >= 2) lines.push({ id, points: f.coords, dotted: true });
    if (shape === "polygon" && f.coords.length >= 3 && (f.kind === "bunker" || f.kind === "water")) {
      polygons.push({ id, kind: f.kind, points: f.coords });
    }
  });
  return { lines, polygons };
}
