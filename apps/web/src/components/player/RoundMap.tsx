"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { HOLE_POINT_KINDS, metersTo, type DistanceUnit, type GeoFix, type HolePoints, type LatLng } from "@golps/core";
import { GolfMap, type MapCircle, type MapLine, type MapMarker } from "@/components/map/GolfMap";

/** Mapa satelital del hoyo con la posición del jugador (a pantalla completa). */
export function RoundMap({
  points,
  fix,
  unit,
  centerDistance,
  holeNumber,
  onClose,
}: {
  points: HolePoints;
  fix: GeoFix | null;
  unit: DistanceUnit;
  centerDistance: number | null;
  holeNumber: number;
  onClose: () => void;
}) {
  const t = useTranslations();
  const holePoints = HOLE_POINT_KINDS.map((k) => points[k]).filter((p): p is LatLng => !!p);
  const player = fix ? { lat: fix.lat, lng: fix.lng } : null;

  const markers = useMemo<MapMarker[]>(() => {
    const ms: MapMarker[] = HOLE_POINT_KINDS.flatMap((k) => (points[k] ? [{ id: k, kind: k, position: points[k]! }] : []));
    if (player) ms.push({ id: "player", kind: "player", position: player });
    return ms;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- player se deriva de fix
  }, [points, fix?.lat, fix?.lng]);

  const lines = useMemo<MapLine[]>(
    () => (player && points.green_center ? [{ id: "aim", points: [player, points.green_center], dashed: true }] : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fix?.lat, fix?.lng, points.green_center],
  );

  const circles = useMemo<MapCircle[]>(
    () => (fix ? [{ id: "accuracy", center: { lat: fix.lat, lng: fix.lng }, radiusM: fix.accuracyM }] : []),
    [fix],
  );

  // Encuadre inicial: hoyo completo; si el jugador está cerca (< 700 m), lo incluye.
  const fitPoints = player && points.green_center && holePoints.length ? [...holePoints, player] : holePoints;
  const center = points.green_center ?? player ?? holePoints[0] ?? { lat: -38.4, lng: -63.6 };

  return (
    <div className="fixed inset-0 z-40 bg-black">
      <GolfMap
        className="absolute inset-0"
        showControls={false}
        initialCenter={center}
        initialZoom={17}
        initialFit={fitPoints.length >= 2 ? fitPoints : undefined}
        fitPadding={{ top: 110, bottom: 60, left: 40, right: 40 }}
        markers={markers}
        lines={lines}
        circles={circles}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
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
    </div>
  );
}
