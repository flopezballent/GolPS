"use client";

import { useMemo, useState } from "react";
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
  type CourseFeature,
  type GpsNotice,
  type TeeColor,
} from "@golps/core";
import { Crosshair } from "@/components/map/Crosshair";
import { featureLayers, NO_FEATURES } from "@/components/map/features";
import { GolfMap, type MapCircle, type MapLine, type MapMarker, type MapPolygon } from "@/components/map/GolfMap";
import { IconChevronLeft, IconTip } from "@/components/ui/Icons";
import { GpsNoticeLine } from "./GpsNoticeLine";
import { TipsSheet } from "./TipsSheet";
import { NO_SHOTS, shotPath, teeColors } from "./HoleMiniMap";

/** Punto medio de un tramo corto (a escala de un hoyo, el promedio de coordenadas alcanza). */
const midpoint = (a: LatLng, b: LatLng): LatLng => ({ lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 });

/** Mapa satelital del hoyo con la posición del jugador (a pantalla completa, tee abajo y green arriba). */
export function RoundMap({
  tee,
  green,
  distances,
  fix,
  unit,
  holeNumber,
  par,
  onClose,
  onMovePlayer,
  shots = NO_SHOTS,
  teeColor,
  notice = null,
  tips = null,
  features = NO_FEATURES,
}: {
  tee: LatLng | null;
  green: LatLng[] | null;
  /** Entrada / centro / fondo calculados desde la posición actual. */
  distances: GreenDistances | null;
  fix: GeoFix | null;
  unit: DistanceUnit;
  holeNumber: number;
  par: number | null;
  onClose: () => void;
  /** Modo prueba: tocar el mapa o arrastrar el punto azul mueve al jugador. */
  onMovePlayer?: (p: LatLng) => void;
  /** Golpes marcados en el hoyo (en orden). */
  shots?: LatLng[];
  /** Color de la salida del jugador (pinta el chinche del tee). */
  teeColor?: TeeColor;
  /** Aviso de ubicación imprecisa o desactualizada. */
  notice?: GpsNotice | null;
  /** Tips del club para el hoyo (botón «Tips»). */
  tips?: string | null;
  /** Capa de elementos de la cancha. */
  features?: CourseFeature[];
}) {
  const t = useTranslations();
  // Mira: distancia desde el jugador hasta el centro del mapa (se mide moviendo el mapa).
  const [aim, setAim] = useState<LatLng | null>(null);
  const [tipsOpen, setTipsOpen] = useState(false);
  const player = useMemo(() => (fix ? { lat: fix.lat, lng: fix.lng } : null), [fix]);
  const centroid = useMemo(() => (green ? polygonCentroid(green) : null), [green]);
  const playerNear = player && centroid ? haversineMeters(player, centroid) < 800 : false;
  // Desde dónde se mide la mira: el jugador si está en el hoyo; si no, la salida (para estudiar el hoyo).
  const origin = playerNear ? player : tee;

  const markers = useMemo<MapMarker[]>(() => {
    const ms: MapMarker[] = [];
    if (tee) ms.push({ id: "tee", kind: "tee", position: tee, ...teeColors(teeColor) });
    if (distances && playerNear) {
      // Entrada y fondo se mueven con el jugador: donde su línea al centro entra y sale del green.
      ms.push({ id: "front", kind: "green_front", position: distances.front.point, variant: "dot" });
      ms.push({ id: "back", kind: "green_back", position: distances.back.point, variant: "dot" });
    }
    if (centroid) ms.push({ id: "center", kind: "green_center", position: centroid, variant: "dot" });
    shots.forEach((p, i) => ms.push({ id: `shot-${i}`, kind: "shot", position: p, label: String(i + 1) }));
    if (player) ms.push({ id: "player", kind: "player", position: player, draggable: !!onMovePlayer });
    // Distancias de la línea de juego, en la mitad de cada tramo: origen → mira y mira → green.
    if (origin && aim && centroid) {
      const fmtLeg = (a: LatLng, b: LatLng) => String(Math.round(metersTo(haversineMeters(a, b), unit)));
      ms.push({ id: "leg-1", kind: "distance", position: midpoint(origin, aim), label: fmtLeg(origin, aim) });
      ms.push({ id: "leg-2", kind: "distance", position: midpoint(aim, centroid), label: fmtLeg(aim, centroid) });
    }
    return ms;
  }, [tee, distances, playerNear, centroid, player, onMovePlayer, shots, teeColor, origin, aim, unit]);

  // Capa de la cancha (fuera de límite, bunkers, agua) debajo del green y las líneas del jugador.
  const layer = useMemo(() => featureLayers(features), [features]);
  const polygons = useMemo<MapPolygon[]>(
    () => [...layer.polygons, ...(green ? [{ id: "green", kind: "green" as const, points: green }] : [])],
    [layer, green],
  );

  // Línea de juego: jugador → entrada → centro → fondo (todos alineados, como Garmin).
  const lines = useMemo<MapLine[]>(
    () =>
      [
        ...layer.lines,
        // Línea de juego quebrada en la mira: origen → punto elegido → centro del green.
        ...(origin && aim && centroid ? [{ id: "aim", points: [origin, aim, centroid] }] : []),
        ...shotPath(shots, playerNear ? player : null, tee),
      ],
    [origin, aim, centroid, playerNear, player, shots, tee, layer],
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
  const fmt = (m: number | null | undefined) => (m == null || !playerNear ? "—" : String(Math.round(metersTo(m, unit))));
  const unitLabel = unit === "yd" ? t("common.yards") : t("common.meters");

  return (
    <div className="fixed inset-0 z-40 bg-augusta-deep text-cream">
      <GolfMap
        className="absolute inset-0"
        showControls={false}
        compactAttribution
        bottomInset={onMovePlayer ? 60 : 12}
        initialCenter={center}
        initialZoom={17}
        initialFit={fitPoints.length >= 2 ? fitPoints : undefined}
        initialBearing={bearing}
        fitPadding={{ top: 120, bottom: onMovePlayer ? 80 : 40, left: 40, right: 40 }}
        markers={markers}
        polygons={polygons}
        lines={lines}
        circles={circles}
        onMapClick={onMovePlayer}
        onMarkerDragEnd={onMovePlayer ? (id, p) => id === "player" && onMovePlayer(p) : undefined}
        onCenterChange={setAim}
      />

      {/* Mira central: el punto elegido (las distancias van sobre la línea de juego). */}
      <Crosshair className="z-[5]" />

      {/* Degradé superior para que el encabezado se lea sobre cualquier imagen */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-augusta-deep/85 to-transparent" aria-hidden />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex shrink-0 flex-col items-start gap-2">
          <button
            onClick={onClose}
            aria-label={t("player.closeMap")}
            className="pointer-events-auto flex h-12 shrink-0 items-center gap-1 rounded-[14px] bg-gold pl-2 pr-3.5 text-[15px] font-bold text-ink shadow-lg active:brightness-90"
          >
            <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
            {t("player.back")}
          </button>
          {tips ? (
            <button onClick={() => setTipsOpen(true)} className="pointer-events-auto flex min-h-10 items-center gap-1.5 rounded-full border border-cream/15 bg-augusta-deep/80 px-3.5 text-sm font-bold text-cream shadow-lg backdrop-blur-md active:bg-augusta-deep">
              <IconTip width={17} height={17} strokeWidth={2.2} className="text-gold" />
              {t("player.tips")}
            </button>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col pt-1">
          <h1 className="font-display text-[26px] font-bold leading-none">
            {t("player.hole")} {holeNumber}
          </h1>
          {par ? (
            <span className="text-[13px] font-semibold uppercase tracking-[0.06em] text-cream/85">
              {t("player.par")} {par}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-end rounded-[18px] bg-augusta-deep/90 px-3.5 py-2">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold">{t("distances.center")}</span>
          <span className="flex items-baseline gap-1">
            <span className="text-[40px] font-extrabold leading-none tracking-[-0.03em] text-gold tabular">{fmt(distances?.center.distanceM)}</span>
            <span className="text-sm font-bold text-gold">{unitLabel}</span>
          </span>
          <span className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-cream/85 tabular">
            {t("distances.back").charAt(0)} {fmt(distances?.back.distanceM)} · {t("distances.front").charAt(0)} {fmt(distances?.front.distanceM)}
          </span>
          <GpsNoticeLine notice={notice} className="mt-1 max-w-[10rem] justify-end text-right" />
        </div>
      </div>

      {/* Abajo: ayuda del modo prueba (arriba siempre está el green). */}
      {onMovePlayer ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center px-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <span className="rounded-full bg-gold px-3.5 py-2 text-center text-xs font-extrabold uppercase tracking-[0.08em] text-ink">
            {t("player.simMapHint")}
          </span>
        </div>
      ) : null}
      {tipsOpen && tips ? <TipsSheet holeNumber={holeNumber} tips={tips} onClose={() => setTipsOpen(false)} /> : null}
    </div>
  );
}
