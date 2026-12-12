"use client";

// Proveedor Mapbox GL JS (requiere token y cuenta Mapbox).
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { env } from "@/lib/env";
import { createGlGolfMap, type GlAdapter } from "../createGlGolfMap";

const STYLES = {
  satellite: "mapbox://styles/mapbox/satellite-streets-v12",
  streets: "mapbox://styles/mapbox/streets-v12",
};

const adapter: GlAdapter = {
  createMap({ container, variant, center, zoom, bearing, interactive }) {
    mapboxgl.accessToken = env.mapboxToken;
    const map = new mapboxgl.Map({
      container,
      style: STYLES[variant],
      center,
      zoom,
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
    new mapboxgl.Marker({ element, draggable, anchor }) as unknown as ReturnType<GlAdapter["createMarker"]>,
  createNavigationControl: () => new mapboxgl.NavigationControl({ showCompass: true }),
  createAttributionControl: (compact) => new mapboxgl.AttributionControl(compact ? { compact: true } : {}),
  unavailable: () => (env.mapboxToken ? null : "Falta NEXT_PUBLIC_MAPBOX_TOKEN en .env.local"),
};

export default createGlGolfMap(adapter);
