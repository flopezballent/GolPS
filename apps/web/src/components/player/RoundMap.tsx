"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import {
  haversineMeters,
  holeBearing,
  metersTo,
  polygonCentroid,
  type DistanceUnit,
  type GeoFix,
  type GreenDistances,
  type LatLng,
} from "@golps/core";
import { GolfMap, type MapCircle, type MapLine, type MapMarker, type MapPolygon } from "@/components/map/GolfMap";

/** Mapa satelital del hoyo con la posición del jugador (a pantalla completa, tee abajo y green arriba). */
export function RoundMap({
  tee,
  green,
  distances,
  fix,
  unit,
  holeNumber,
  onClose,
  onMovePlayer,
}: {
  tee: LatLng | null;
  green: LatLng[] | null;
  /** Entrada / centro / fondo calculados desde la posición actual. */
  distances: GreenDistances | null;
  fix: GeoFix | null;
  unit: DistanceUnit;
  holeNumber: number;
  onClose: () => void;
  /** Modo prueba: tocar el mapa o arrastrar el punto azul mueve al jugador. */
  onMovePlayer?: (p: LatLng) => void;
}) {
  const t = useTranslations();
  const player = useMemo(() => (fix ? { lat: fix.lat, lng: fix.lng } : null), [fix]);
  const centroid = useMemo(() => (green ? polygonCentroid(green) : null), [green]);
  const playerNear = player && centroid ? haversineMeters(player, centroid) < 800 : false;

  const markers = useMemo<MapMarker[]>(() => {
    const ms: MapMarker[] = [];
    if (tee) ms.push({ id: "tee", kind: "tee", position: tee });
    if (distances && playerNear) {
      // Entrada y fondo se mueven con el jugador: donde su línea al centro entra y sale del green.
      ms.push({ id: "front", kind: "green_front", position: distances.front.point, variant: "dot" });
      ms.push({ id: "back", kind: "green_back", position: distances.back.point, variant: "dot" });
    }
    if (centroid) ms.push({ id: "center", kind: "green_center", position: centroid, variant: "dot" });
    if (player) ms.push({ id: "player", kind: "player", position: player, draggable: !!onMovePlayer });
    return ms;
  }, [tee, distances, playerNear, centroid, player, onMovePlayer]);

  const polygons = useMemo<MapPolygon[]>(() => (green ? [{ id: "green", kind: "green", points: green }] : []), [green]);

  // Línea de juego: jugador → entrada → centro → fondo (todos alineados, como Garmin).
  const lines = useMemo<MapLine[]>(
    () =>
      player && centroid && playerNear
        ? [{ id: "aim", points: [player, distances?.method === "line" ? distances.back.point : centroid], dashed: true }]
        : [],
    [player, centroid, playerNear, distances],
  );

  const circles = useMemo<MapCircle[]>(
    () => (fix && !onMovePlayer ? [{ id: "accuracy", center: { lat: fix.lat, lng: fix.lng }, radiusM: fix.accuracyM }] : []),
    [fix, onMovePlayer],
  );

  // Orientación fija por hoyo: tee abajo, green arriba (como en los relojes de golf).
  const bearing = holeBearing(tee ?? player, centroid);
  // Encuadre: cerca del green (< 200 m) → "vista de green" (green + jugador); si no, el hoyo
  // completo (con el jugador solo si está a menos de 800 m; si no, el mapa mostraría kilómetros).
  const holePoints = [...(tee ? [tee] : []), ...(green ?? [])];
  const approach = player && centroid && green ? haversineMeters(player, centroid) < 200 : false;
  const fitPoints = approach && player && green ? [...green, player] : playerNear && player ? [...holePoints, player] : holePoints;
  const center = centroid ?? player ?? tee ?? { lat: -38.4, lng: -63.6 };
  const centerDistance = distances?.center.distanceM ?? null;

  return (
    <div className="fixed inset-0 z-40 bg-black">
      <GolfMap
        className="absolute inset-0"
        showControls={false}
        initialCenter={center}
        initialZoom={17}
        initialFit={fitPoints.length >= 2 ? fitPoints : undefined}
        initialBearing={bearing}
        fitPadding={{ top: 170, bottom: 70, left: 50, right: 50 }}
        markers={markers}
        polygons={polygons}
        lines={lines}
        circles={circles}
        onMapClick={onMovePlayer}
        onMarkerDragEnd={onMovePlayer ? (id, p) => id === "player" && onMovePlayer(p) : undefined}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-start justify-between gap-2">
          <button
            onClick={onClose}
            className="pointer-events-auto min-h-14 rounded-2xl bg-white px-5 text-lg font-black text-ink shadow-lg"
          >
            ✕ {t("player.closeMap")}
          </button>
          <div className="rounded-2xl bg-black/85 px-4 py-2 text-right text-white shadow-lg">
            <div className="text-xs font-bold uppercase text-neutral-400">
              {t("player.hole")} {holeNumber} · {t("distances.center")}
            </div>
            <div className="text-4xl font-black leading-none tabular">
              {centerDistance == null || !playerNear ? "—" : Math.round(metersTo(centerDistance, unit))}
              <span className="ml-1 text-base text-neutral-400">{unit === "yd" ? t("common.yards") : t("common.meters")}</span>
            </div>
          </div>
        </div>
        {onMovePlayer ? (
          <span className="self-center rounded-xl bg-amber-400 px-4 py-2 text-sm font-black text-black shadow-lg">{t("player.simMapHint")}</span>
        ) : null}
      </div>
    </div>
  );
}
