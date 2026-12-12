"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import {
  haversineMeters,
  HOLE_POINT_KINDS,
  holeBearing,
  metersTo,
  type DistanceUnit,
  type GeoFix,
  type HolePoints,
  type LatLng,
} from "@golps/core";
import { GolfMap, type MapCircle, type MapLine, type MapMarker } from "@/components/map/GolfMap";

/** Mapa satelital del hoyo con la posición del jugador (a pantalla completa). */
export function RoundMap({
  points,
  fix,
  unit,
  centerDistance,
  holeNumber,
  onClose,
  onMovePlayer,
}: {
  points: HolePoints;
  fix: GeoFix | null;
  unit: DistanceUnit;
  centerDistance: number | null;
  holeNumber: number;
  onClose: () => void;
  /** Modo prueba: tocar el mapa o arrastrar el punto azul mueve al jugador. */
  onMovePlayer?: (p: LatLng) => void;
}) {
  const t = useTranslations();
  const holePoints = HOLE_POINT_KINDS.map((k) => points[k]).filter((p): p is LatLng => !!p);
  const player = fix ? { lat: fix.lat, lng: fix.lng } : null;

  const markers = useMemo<MapMarker[]>(() => {
    const ms: MapMarker[] = HOLE_POINT_KINDS.flatMap((k) => (points[k] ? [{ id: k, kind: k, position: points[k]! }] : []));
    if (player) ms.push({ id: "player", kind: "player", position: player, draggable: !!onMovePlayer });
    return ms;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- player se deriva de fix
  }, [points, fix?.lat, fix?.lng, onMovePlayer]);

  const lines = useMemo<MapLine[]>(
    () => (player && points.green_center ? [{ id: "aim", points: [player, points.green_center], dashed: true }] : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fix?.lat, fix?.lng, points.green_center],
  );

  const circles = useMemo<MapCircle[]>(
    () => (fix ? [{ id: "accuracy", center: { lat: fix.lat, lng: fix.lng }, radiusM: fix.accuracyM }] : []),
    [fix],
  );

  // Orientación fija por hoyo: tee abajo, green arriba (como en los relojes de golf).
  const green = points.green_center ?? points.green_front ?? points.green_back;
  const bearing = holeBearing(points.tee ?? player, green);
  // Encuadre: el hoyo completo; el jugador solo si está cerca (si no, el mapa mostraría kilómetros).
  const playerNear = player && green ? haversineMeters(player, green) < 800 : false;
  const fitPoints = playerNear && player ? [...holePoints, player] : holePoints;
  const center = green ?? player ?? holePoints[0] ?? { lat: -38.4, lng: -63.6 };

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
              {centerDistance == null ? "—" : Math.round(metersTo(centerDistance, unit))}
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
