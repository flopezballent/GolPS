"use client";

// Proveedor MapLibre GL JS (open source, sin cuenta ni token).
// Satelital: Esri World Imagery. Calles: OpenStreetMap. Ambos exigen atribución visible.
// ⚠ Para uso comercial a escala, revisar términos de Esri/OSM o pasar a un proveedor con contrato
//   (MapTiler, Mapbox, Google): solo cambia este archivo o NEXT_PUBLIC_MAP_PROVIDER.
import * as maplibregl from "maplibre-gl";
import type { StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { createGlGolfMap, type GlAdapter } from "../createGlGolfMap";

const SATELLITE: StyleSpecification = {
  version: 8,
  sources: {
    imagery: {
      type: "raster",
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
      tileSize: 256,
      // En zonas rurales de Argentina (p. ej. Tandil) Esri tiene imagen hasta z17 (~1 m/píxel);
      // en z18+ devuelve "Map data not yet available". Con maxzoom 17 el mapa sobre-amplía z17.
      maxzoom: 17,
      attribution: "Imágenes © Esri, Maxar, Earthstar Geographics",
    },
  },
  layers: [{ id: "imagery", type: "raster", source: "imagery" }],
};

const STREETS: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>",
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

// El worker se sirve desde public/vendor (lo copia scripts/copy-maplibre-worker.mjs):
// la detección automática de MapLibre no funciona una vez empaquetado por Next.
let workerConfigured = false;
function configureWorker() {
  if (workerConfigured) return;
  maplibregl.setWorkerUrl(`${window.location.origin}/vendor/maplibre-gl-worker.mjs?v=${maplibregl.getVersion()}`);
  workerConfigured = true;
}

const adapter: GlAdapter = {
  createMap({ container, variant, center, zoom, bearing, interactive }) {
    configureWorker();
    const map = new maplibregl.Map({
      container,
      style: variant === "satellite" ? SATELLITE : STREETS,
      center,
      zoom,
      maxZoom: 20,
      bearing,
      interactive,
      attributionControl: false, // se agrega aparte, en la esquina que pida <GolfMap>
      // Sin rotación ni inclinación: el norte siempre arriba (menos confuso al marcar puntos).
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    });
    map.touchZoomRotate.disableRotation();
    return map as unknown as ReturnType<GlAdapter["createMap"]>;
  },
  createMarker: (element, draggable, anchor) =>
    new maplibregl.Marker({ element, draggable, anchor }) as unknown as ReturnType<GlAdapter["createMarker"]>,
  createNavigationControl: () => new maplibregl.NavigationControl({ showCompass: true }),
  createAttributionControl: (compact) => new maplibregl.AttributionControl(compact ? { compact: true } : {}),
};

export default createGlGolfMap(adapter);
