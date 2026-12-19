"use client";

// Implementación común para SDKs "estilo Mapbox GL" (Mapbox GL JS y MapLibre GL JS comparten API).
// Cada proveedor concreto solo aporta la librería y el estilo base.
import { useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import type { FeatureCollection } from "geojson";
import { fitRotated, type Padding } from "@golps/core";
import type { GolfMapProps, MapPadding } from "../types";
import { circlesGeoJSON, heatGeoJSON, linesGeoJSON, markerAnchor, OVERLAY_LAYERS, polygonsGeoJSON, styleMarkerEl, toLngLat, type MarkerAnchor } from "./shared";

type LngLatTuple = [number, number];

/** Subconjunto de la API de Mapbox/MapLibre que usamos. */
interface GlMarker {
  setLngLat(ll: LngLatTuple): GlMarker;
  addTo(map: GlMap): GlMarker;
  remove(): void;
  getElement(): HTMLElement;
  setDraggable(draggable: boolean): GlMarker;
  getLngLat(): { lat: number; lng: number };
  on(event: "dragstart" | "dragend", fn: () => void): unknown;
}
interface GlSource {
  setData(data: FeatureCollection): unknown;
}
interface GlMap {
  on(event: "load", fn: () => void): unknown;
  on(event: "click", fn: (e: { lngLat: { lat: number; lng: number } }) => void): unknown;
  on(event: "move", fn: () => void): unknown;
  addControl(control: unknown, position?: string): unknown;
  addSource(id: string, source: { type: "geojson"; data: FeatureCollection }): unknown;
  addLayer(layer: unknown): unknown;
  getSource(id: string): unknown;
  easeTo(opts: { center: LngLatTuple; zoom?: number; bearing?: number; duration?: number }): unknown;
  getBearing(): number;
  getCenter(): { lat: number; lng: number };
  resize(): unknown;
  remove(): void;
}

export interface GlAdapter {
  createMap(opts: {
    container: HTMLElement;
    variant: "satellite" | "streets";
    center: LngLatTuple;
    zoom: number;
    bearing: number;
    interactive: boolean;
    compactAttribution: boolean;
  }): GlMap;
  createMarker(el: HTMLElement, draggable: boolean, anchor: MarkerAnchor): GlMarker;
  createNavigationControl(): unknown;
  createAttributionControl(compact: boolean): unknown;
  /** Si devuelve un nodo, se muestra en lugar del mapa (p. ej. falta configuración). */
  unavailable?(): ReactNode | null;
}

function toPadding(p: MapPadding): Padding {
  return typeof p === "number" ? { top: p, right: p, bottom: p, left: p } : p;
}

export function createGlGolfMap(adapter: GlAdapter) {
  return function GlGolfMap({
    ref,
    initialCenter,
    initialZoom = 16,
    initialFit,
    initialBearing = 0,
    fitMaxZoom = 18,
    markers = [],
    lines = [],
    circles = [],
    polygons = [],
    heatPoints,
    variant = "satellite",
    fitPadding = 60,
    showControls = true,
    interactive = true,
    compactAttribution = false,
    bottomInset = 0,
    attributionPosition = "bottom-right",
    onMarkerDragEnd,
    onMapClick,
    onMarkerClick,
    onCenterChange,
  }: GolfMapProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<GlMap | null>(null);
    const markerRefs = useRef(new Map<string, { marker: GlMarker; dragging: boolean }>());
    const callbacks = useRef({ onMarkerDragEnd, onMapClick, onMarkerClick, onCenterChange });
    const [loaded, setLoaded] = useState(false);
    const unavailable = adapter.unavailable?.() ?? null;

    useEffect(() => {
      callbacks.current = { onMarkerDragEnd, onMapClick, onMarkerClick, onCenterChange };
    });

    // Inicialización (una vez).
    useEffect(() => {
      if (!containerRef.current) return;
      const el = containerRef.current;
      // Encuadre propio (fitRotated): con el mapa rotado, fitBounds dejaría espacio vacío.
      const cam = initialFit?.length
        ? fitRotated(initialFit, initialBearing, { width: el.clientWidth, height: el.clientHeight }, toPadding(fitPadding), {
            maxZoom: fitMaxZoom,
          })
        : null;
      const map = adapter.createMap({
        container: el,
        variant,
        center: toLngLat(cam?.center ?? initialCenter),
        zoom: cam?.zoom ?? initialZoom,
        bearing: initialBearing,
        interactive,
        compactAttribution,
      });
      map.addControl(adapter.createAttributionControl(compactAttribution), attributionPosition);
      if (showControls) map.addControl(adapter.createNavigationControl(), "top-right");
      map.on("click", (e) => callbacks.current.onMapClick?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
      // Centro del mapa: como mucho una vez por cuadro mientras se arrastra.
      let frame = 0;
      const emitCenter = () => {
        if (frame || !callbacks.current.onCenterChange) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          const c = map.getCenter();
          callbacks.current.onCenterChange?.({ lat: c.lat, lng: c.lng });
        });
      };
      map.on("move", emitCenter);
      emitCenter();
      map.on("load", () => {
        map.addSource("golps-polygons", { type: "geojson", data: polygonsGeoJSON() });
        map.addSource("golps-lines", { type: "geojson", data: linesGeoJSON() });
        map.addSource("golps-circles", { type: "geojson", data: circlesGeoJSON() });
        map.addSource("golps-heat", { type: "geojson", data: heatGeoJSON() });
        OVERLAY_LAYERS.forEach((layer) => map.addLayer(layer));
        // Los créditos compactos arrancan desplegados y se pliegan al mover el mapa; en un mapa
        // fijo nunca se moverían, así que los plegamos al cargar (queda el ícono ⓘ).
        if (compactAttribution) collapseAttribution();
        setLoaded(true);
      });
      mapRef.current = map;
      // Los créditos compactos arrancan desplegados y se despliegan de nuevo en cada resize; en un
      // mapa fijo nunca se plegarían solos, así que los plegamos nosotros (queda el ícono ⓘ).
      const collapseAttribution = () =>
        el.querySelectorAll<HTMLElement>("[class*='compact-show']").forEach((n) =>
          [...n.classList].forEach((c) => c.endsWith("compact-show") && n.classList.remove(c)),
        );
      // Los SDKs solo escuchan el resize de la ventana; el contenedor puede cambiar por layout.
      const resizeObserver = new ResizeObserver(() => {
        map.resize();
        if (compactAttribution) requestAnimationFrame(collapseAttribution);
      });
      resizeObserver.observe(containerRef.current);
      const markerMap = markerRefs.current;
      return () => {
        cancelAnimationFrame(frame);
        resizeObserver.disconnect();
        markerMap.forEach(({ marker }) => marker.remove());
        markerMap.clear();
        map.remove();
        mapRef.current = null;
        setLoaded(false);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- center/zoom/fit/variant son iniciales
    }, []);

    // Sincronizar marcadores (diff por id).
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;
      const seen = new Set<string>();
      for (const m of markers) {
        seen.add(m.id);
        const existing = markerRefs.current.get(m.id);
        if (existing) {
          styleMarkerEl(existing.marker.getElement(), m);
          existing.marker.setDraggable(!!m.draggable);
          if (!existing.dragging) existing.marker.setLngLat(toLngLat(m.position));
          continue;
        }
        const el = document.createElement("div");
        styleMarkerEl(el, m);
        const marker = adapter.createMarker(el, !!m.draggable, markerAnchor(m)).setLngLat(toLngLat(m.position)).addTo(map);
        const entry = { marker, dragging: false };
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          callbacks.current.onMarkerClick?.(m.id);
        });
        marker.on("dragstart", () => (entry.dragging = true));
        marker.on("dragend", () => {
          entry.dragging = false;
          const p = marker.getLngLat();
          callbacks.current.onMarkerDragEnd?.(m.id, { lat: p.lat, lng: p.lng });
        });
        markerRefs.current.set(m.id, entry);
      }
      for (const [id, { marker }] of markerRefs.current) {
        if (!seen.has(id)) {
          marker.remove();
          markerRefs.current.delete(id);
        }
      }
    }, [markers]);

    useEffect(() => {
      if (!loaded) return;
      (mapRef.current?.getSource("golps-lines") as GlSource | undefined)?.setData(linesGeoJSON(lines));
    }, [lines, loaded]);

    useEffect(() => {
      if (!loaded) return;
      (mapRef.current?.getSource("golps-polygons") as GlSource | undefined)?.setData(polygonsGeoJSON(polygons));
    }, [polygons, loaded]);

    useEffect(() => {
      if (!loaded) return;
      (mapRef.current?.getSource("golps-circles") as GlSource | undefined)?.setData(circlesGeoJSON(circles));
    }, [circles, loaded]);

    useEffect(() => {
      if (!loaded) return;
      (mapRef.current?.getSource("golps-heat") as GlSource | undefined)?.setData(heatGeoJSON(heatPoints));
    }, [heatPoints, loaded]);

    useImperativeHandle(ref, () => ({
      centerOn(position, zoom) {
        mapRef.current?.easeTo({ center: toLngLat(position), ...(zoom != null ? { zoom } : {}) });
      },
      fitPoints(points, opts) {
        const map = mapRef.current;
        const el = containerRef.current;
        if (!map || !el) return;
        const bearing = opts?.bearing ?? map.getBearing();
        const cam = fitRotated(points, bearing, { width: el.clientWidth, height: el.clientHeight }, toPadding(opts?.padding ?? fitPadding), {
          maxZoom: opts?.maxZoom ?? 18,
        });
        if (cam) {
          map.easeTo({ center: toLngLat(cam.center), zoom: cam.zoom, bearing: cam.bearing, ...(opts?.animate === false ? { duration: 0 } : {}) });
        }
      },
      getCenter() {
        const c = mapRef.current?.getCenter();
        return c ? { lat: c.lat, lng: c.lng } : null;
      },
    }));

    // Controles inferiores (créditos) por encima de barras superpuestas.
    useEffect(() => {
      const el = containerRef.current;
      if (!el || !loaded) return;
      el.querySelectorAll<HTMLElement>("[class$='ctrl-bottom-left'], [class$='ctrl-bottom-right'], [class*='ctrl-bottom-']").forEach((n) => {
        n.style.bottom = `${bottomInset}px`;
      });
    }, [bottomInset, loaded]);

    if (unavailable) {
      return <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-white">{unavailable}</div>;
    }
    // Estilo inline a propósito: el CSS del SDK (.maplibregl-map / .mapboxgl-map) fuerza
    // position: relative y, con clases, el contenedor quedaba con alto 0.
    return <div ref={containerRef} style={{ position: "absolute", inset: 0 }} />;
  };
}
