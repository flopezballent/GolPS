"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { haversineMeters, holeBearing, polygonCentroid, shotStartPoints, type GeoFix, type GreenDistances, type CourseFeature, type LatLng, type TeeColor } from "@golps/core";
import { featureLayers, NO_FEATURES } from "@/components/map/features";
import { GolfMap, type GolfMapHandle, type MapLine, type MapMarker, type MapPolygon } from "@/components/map/GolfMap";
import { TEE_STYLE } from "@/lib/player/tees";

export const NO_SHOTS: LatLng[] = [];

/** Chinche del tee con el color de la salida del jugador (azul por defecto). */
export function teeColors(color: TeeColor | undefined): Pick<MapMarker, "fill" | "textColor"> {
  return color ? { fill: TEE_STYLE[color].bg, textColor: TEE_STYLE[color].fg } : {};
}

/**
 * Recorrido de los golpes marcados (dorado): la primera marca es el golpe 1; arranca en el tee
 * solo si claramente faltó marcar la salida. Punteado, desde la última marca hasta el jugador.
 */
export function shotPath(shots: LatLng[], player: LatLng | null, tee: LatLng | null): MapLine[] {
  if (!shots.length) return [];
  const gold = "#ffcd00";
  const ls: MapLine[] = [];
  const fromTee = shotStartPoints(tee, shots);
  if (fromTee.length >= 2) ls.push({ id: "shots", points: fromTee, color: gold });
  if (player) ls.push({ id: "shots-live", points: [shots[shots.length - 1]!, player], color: gold, dashed: true });
  return ls;
}

/** Más allá de esto no encuadramos al jugador (el mapa mostraría kilómetros). */
const NEAR_M = 800;
/** Desde más lejos el green se ve chico y entrada/centro/fondo se pisan: solo el centro. */
const GREEN_DOTS_M = 350;

/**
 * Mapa fijo del hoyo (no se mueve ni se toca): siempre encuadra al jugador y el green, con
 * la línea de juego hacia arriba. Si el jugador está lejos o sin GPS, muestra el hoyo entero.
 */
export function HoleMiniMap({
  tee,
  green,
  fix,
  distances,
  fadeRight = 0.42,
  padTop = 28,
  padBottom = 76,
  attributionBottom = 0,
  attributionLeft = false,
  shots = NO_SHOTS,
  teeColor,
  features = NO_FEATURES,
  className = "",
}: {
  tee: LatLng | null;
  green: LatLng[] | null;
  fix: GeoFix | null;
  distances: GreenDistances | null;
  /** Fracción del ancho (a la derecha) que queda bajo el fundido: el encuadre la evita. */
  fadeRight?: number;
  /** Margen superior/inferior del encuadre en px (p. ej. paneles que flotan sobre el mapa). */
  padTop?: number;
  padBottom?: number;
  /** Sube el ícono de créditos (ⓘ) por encima de paneles que tapan el borde inferior (px). */
  attributionBottom?: number;
  /** Créditos abajo a la izquierda (por defecto a la derecha). */
  attributionLeft?: boolean;
  /** Golpes marcados en el hoyo (en orden). */
  shots?: LatLng[];
  /** Color de la salida del jugador (pinta el chinche del tee). */
  teeColor?: TeeColor;
  /** Capa de elementos de la cancha. */
  features?: CourseFeature[];
  className?: string;
}) {
  const mapRef = useRef<GolfMapHandle>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // Tamaño real del contenedor: el margen se calcula sobre él (no sobre la ventana al cargar),
  // y cada cambio de tamaño (girar el teléfono, barra del navegador, DevTools) reencuadra.
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      setSize((s) => (s && Math.abs(s.w - width) < 1 && Math.abs(s.h - height) < 1 ? s : { w: width, h: height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const padding = useMemo(
    () => ({ top: padTop, bottom: padBottom, left: 18, right: Math.round((size?.w ?? 240) * fadeRight) }),
    [size?.w, fadeRight, padTop, padBottom],
  );
  const player = useMemo(() => (fix ? { lat: fix.lat, lng: fix.lng } : null), [fix]);
  const centroid = useMemo(() => (green ? polygonCentroid(green) : null), [green]);
  const toGreen = player && centroid ? haversineMeters(player, centroid) : Infinity;
  const near = toGreen < NEAR_M;
  const showEnds = toGreen < GREEN_DOTS_M;

  // Encuadre y rotación: jugador + green con la línea jugador→green hacia arriba; si no, el hoyo.
  const view = useMemo(() => {
    const holePts = [...(tee ? [tee] : []), ...(green ?? [])];
    if (near && player && green) {
      const onGreenOrClose = haversineMeters(player, centroid!) < 15;
      return { points: [...green, player], bearing: holeBearing(onGreenOrClose ? (tee ?? player) : player, centroid) };
    }
    return { points: holePts, bearing: holeBearing(tee, centroid) };
  }, [near, player, green, tee, centroid]);

  // Reencuadrar si el jugador se movió > 2 m, el rumbo cambió > 3° o cambió el tamaño del mapa
  // (evita que tiemble con el ruido del GPS, pero nunca queda mirando a otro lado).
  const last = useRef<{ p: LatLng | null; bearing: number; size: string } | null>(null);
  useEffect(() => {
    if (view.points.length < 2 || !size) return;
    const sizeKey = `${Math.round(size.w)}x${Math.round(size.h)}`;
    const prev = last.current;
    const resized = !prev || prev.size !== sizeKey;
    const moved = !prev || !player || !prev.p ? true : haversineMeters(prev.p, player) > 2;
    const turned = !prev || Math.abs(((view.bearing - prev.bearing + 540) % 360) - 180) > 3;
    if (!resized && !moved && !turned) return;
    if (!mapRef.current) return; // el mapa todavía no montó: el encuadre inicial lo resuelve
    last.current = { p: player, bearing: view.bearing, size: sizeKey };
    mapRef.current.fitPoints(view.points, { bearing: view.bearing, padding, maxZoom: 19, animate: !!prev && !resized });
  }, [view, player, padding, size]);

  const markers = useMemo<MapMarker[]>(() => {
    const ms: MapMarker[] = [];
    if (tee && !near) ms.push({ id: "tee", kind: "tee", position: tee, ...teeColors(teeColor) });
    if (distances && showEnds) {
      ms.push({ id: "front", kind: "green_front", position: distances.front.point, variant: "dot" });
      ms.push({ id: "back", kind: "green_back", position: distances.back.point, variant: "dot" });
    }
    if (centroid) ms.push({ id: "center", kind: "green_center", position: centroid, variant: "dot" });
    shots.forEach((p, i) => ms.push({ id: `shot-${i}`, kind: "shot", position: p, label: String(i + 1) }));
    if (player && near) ms.push({ id: "player", kind: "player", position: player });
    return ms;
  }, [tee, near, showEnds, distances, centroid, player, shots, teeColor]);

  // Capa de la cancha (fuera de límite, bunkers, agua) debajo del green y las líneas del jugador.
  const layer = useMemo(() => featureLayers(features), [features]);
  const polygons = useMemo<MapPolygon[]>(
    () => [...layer.polygons, ...(green ? [{ id: "green", kind: "green" as const, points: green }] : [])],
    [layer, green],
  );

  const lines = useMemo<MapLine[]>(() => {
    if (!player || !near || !centroid) return layer.lines;
    const end = distances?.method === "line" ? distances.back.point : centroid;
    return [...layer.lines, { id: "aim", points: [player, end], dashed: true }, ...shotPath(shots, player, tee)];
  }, [player, near, centroid, distances, shots, tee, layer]);

  if (view.points.length < 2) return <div ref={boxRef} className={`bg-neutral-900 ${className}`} aria-hidden />;

  return (
    <div ref={boxRef} className={`pointer-events-none ${className}`} aria-hidden>
      <GolfMap
        ref={mapRef}
        className="absolute inset-0"
        interactive={false}
        compactAttribution
        bottomInset={attributionBottom}
        attributionPosition={attributionLeft ? "bottom-left" : "bottom-right"}
        showControls={false}
        initialCenter={centroid ?? view.points[0]!}
        initialFit={view.points}
        initialBearing={view.bearing}
        fitPadding={padding}
        fitMaxZoom={19}
        markers={markers}
        polygons={polygons}
        lines={lines}
      />
    </div>
  );
}
