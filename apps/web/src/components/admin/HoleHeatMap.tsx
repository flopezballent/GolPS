"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { holeBearing, polygonCentroid, TEE_COLORS, type CourseFeature, type LatLng, type TeeColor } from "@golps/core";
import { featureLayers } from "@/components/map/features";
import { GolfMap, type MapMarker, type MapPolygon } from "@/components/map/GolfMap";
import { TEE_STYLE } from "@/lib/player/tees";

/** Golpe anónimo, lo justo para el mapa. */
export interface HeatShot {
  seq: number;
  from: LatLng;
  to: LatLng | null;
}

type Mode = "all" | "tee" | "from";
const MODES: Mode[] = ["all", "tee", "from"];
const MODE_LABEL = { all: "heatAll", tee: "heatTee", from: "heatFrom" } as const;

/** Mapa del hoyo con el mapa de calor de los golpes marcados por los jugadores. */
export function HoleHeatMap({
  tees,
  green,
  features,
  shots,
}: {
  tees: Partial<Record<TeeColor, LatLng>>;
  green: LatLng[] | null;
  features: CourseFeature[];
  shots: HeatShot[];
}) {
  const t = useTranslations("stats");
  const [mode, setMode] = useState<Mode>("all");

  const points = useMemo(() => {
    if (mode === "from") return shots.map((s) => s.from);
    return shots.filter((s) => s.to && (mode === "all" || s.seq === 1)).map((s) => s.to!);
  }, [shots, mode]);

  const centroid = useMemo(() => (green ? polygonCentroid(green) : null), [green]);
  const teeList = useMemo(() => TEE_COLORS.flatMap((c) => (tees[c] ? [{ color: c, p: tees[c]! }] : [])), [tees]);
  const mainTee = teeList[0]?.p ?? null;

  const markers = useMemo<MapMarker[]>(
    () => [
      ...teeList.map(({ color, p }) => ({
        id: `tee-${color}`,
        kind: "tee" as const,
        position: p,
        fill: TEE_STYLE[color].bg,
        textColor: TEE_STYLE[color].fg,
      })),
      ...(centroid ? [{ id: "center", kind: "green_center" as const, position: centroid, variant: "dot" as const }] : []),
    ],
    [teeList, centroid],
  );
  const layer = useMemo(() => featureLayers(features), [features]);
  const polygons = useMemo<MapPolygon[]>(
    () => [...layer.polygons, ...(green ? [{ id: "green", kind: "green" as const, points: green }] : [])],
    [layer, green],
  );

  // Encuadre: el hoyo (salidas y green). Un golpe mal marcado lejos no debe achicar todo.
  const holePoints = [...teeList.map((x) => x.p), ...(green ?? [])];
  const fit = holePoints.length >= 2 ? holePoints : shots.map((s) => s.from);
  const center = centroid ?? mainTee ?? shots[0]?.from ?? { lat: -38.4, lng: -63.6 };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-1 rounded-[16px] bg-black/25 p-1" role="radiogroup" aria-label={t("heatTitle")}>
        {MODES.map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={mode === m}
            onClick={() => setMode(m)}
            className={`min-h-11 rounded-[12px] px-1 text-sm font-bold leading-tight ${mode === m ? "bg-gold text-ink" : "text-cream active:bg-black/30"}`}
          >
            {t(MODE_LABEL[m])}
          </button>
        ))}
      </div>
      <p className="-mt-1 text-sm text-cream/80">{t(`${MODE_LABEL[mode]}Hint`)}</p>
      <div className="relative h-[62svh] min-h-80 overflow-hidden rounded-[20px] border border-cream/20">
        <GolfMap
          className="absolute inset-0"
          showControls={false}
          compactAttribution
          initialCenter={center}
          initialZoom={17}
          initialFit={fit.length >= 2 ? fit : undefined}
          initialBearing={holeBearing(mainTee, centroid)}
          fitPadding={{ top: 40, bottom: 40, left: 30, right: 30 }}
          markers={markers}
          polygons={polygons}
          lines={layer.lines}
          heatPoints={points}
        />
        <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-augusta-deep/90 px-3 py-1 text-sm font-bold text-cream shadow-lg">
          {t("heatCount", { count: points.length })}
        </span>
      </div>
    </div>
  );
}
