"use client";

import { useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import {
  adjacentHole,
  getScore,
  haversineMeters,
  holeBearing,
  holeOf,
  metersTo,
  polygonCentroid,
  shotsOf,
  shotStartPoints,
  teeFor,
  type DistanceUnit,
  type LatLng,
  type Round,
} from "@golps/core";
import { featureLayers } from "@/components/map/features";
import { GolfMap, type MapLine, type MapMarker, type MapPolygon } from "@/components/map/GolfMap";
import { IconChevronLeft, IconChevronRight, IconClose } from "@/components/ui/Icons";
import { useUnit } from "@/lib/player/useUnit";
import { teeColors } from "./HoleMiniMap";

/** Tan cerca del tee que el chinche ya lo representa (no se dibuja el número encima). */
const AT_TEE_M = 20;
const GOLD = "#ffcd00";

/** Un tramo del recorrido: de dónde a dónde fue un golpe. */
interface Leg {
  from: LatLng;
  to: LatLng;
  meters: number;
  /** Último tramo hasta el green: no se sabe dónde quedó la pelota, se mide al centro. */
  toGreen: boolean;
}

/**
 * Recorrido de los golpes de un hoyo: arranca en el tee (si la primera marca no es el tee),
 * sigue por cada marca y, si hubo putts, termina en el centro del green.
 */
export function shotLegs(tee: LatLng | null, shots: LatLng[], greenCenter: LatLng | null, putts: number, fullShots: number): Leg[] {
  const pts = shotStartPoints(tee, shots, fullShots);
  const legs: Leg[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    legs.push({ from: pts[i]!, to: pts[i + 1]!, meters: haversineMeters(pts[i]!, pts[i + 1]!), toGreen: false });
  }
  const last = pts[pts.length - 1];
  if (last && greenCenter && putts > 0) legs.push({ from: last, to: greenCenter, meters: haversineMeters(last, greenCenter), toGreen: true });
  return legs;
}

/** Repaso de un hoyo de una ronda terminada: mapa con el recorrido y la distancia de cada golpe. */
export function HoleReview({ round, holeNumber, onClose, onNavigate }: { round: Round; holeNumber: number; onClose: () => void; onNavigate: (n: number) => void }) {
  const t = useTranslations("player");
  const tc = useTranslations("common");
  const [unit] = useUnit();
  const hole = holeOf(round, holeNumber);
  const score = getScore(round, holeNumber);
  const prev = adjacentHole(round, holeNumber, -1);
  const next = adjacentHole(round, holeNumber, 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && prev != null) onNavigate(prev);
      if (e.key === "ArrowRight" && next != null) onNavigate(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onNavigate, prev, next]);

  const tee = hole ? teeFor(hole, round.tee) : null;
  const green = hole?.green && hole.green.length >= 3 ? hole.green : null;
  const centroid = useMemo(() => (green ? polygonCentroid(green) : null), [green]);
  const shots = useMemo(() => shotsOf(round, holeNumber).map((s) => ({ lat: s.lat, lng: s.lng })), [round, holeNumber]);
  const fullShots = Math.max(0, score.strokes - score.putts);
  const points = useMemo(() => shotStartPoints(tee, shots, fullShots), [tee, shots, fullShots]);
  const legs = useMemo(() => shotLegs(tee, shots, centroid, score.putts, fullShots), [tee, shots, centroid, score.putts, fullShots]);

  const markers = useMemo<MapMarker[]>(() => {
    const ms: MapMarker[] = [];
    if (tee) ms.push({ id: "tee", kind: "tee", position: tee, ...teeColors(round.tee) });
    // Un punto numerado por golpe (el que sale del tee ya lo marca el chinche del tee).
    points.forEach((p, i) => {
      if (tee && haversineMeters(tee, p) <= AT_TEE_M) return;
      ms.push({ id: `shot-${i}`, kind: "shot", position: p, label: String(i + 1) });
    });
    if (centroid) ms.push({ id: "center", kind: "green_center", position: centroid, variant: "dot" });
    return ms;
  }, [tee, points, centroid, round.tee]);

  const features = round.course.features;
  // Capa de la cancha (fuera de límite, bunkers, agua) debajo del green y las líneas del jugador.
  const layer = useMemo(() => featureLayers(features), [features]);
  const polygons = useMemo<MapPolygon[]>(
    () => [...layer.polygons, ...(green ? [{ id: "green", kind: "green" as const, points: green }] : [])],
    [layer, green],
  );
  const lines = useMemo<MapLine[]>(
    () => [...layer.lines, ...legs.map((l, i) => ({ id: `leg-${i}`, points: [l.from, l.to], color: GOLD, dashed: l.toGreen }))],
    [legs, layer],
  );

  const fit = useMemo(() => [...(tee ? [tee] : []), ...shots, ...(green ?? [])], [tee, shots, green]);
  const bearing = holeBearing(tee ?? shots[0] ?? null, centroid);
  const fmt = (m: number) => `${Math.round(metersTo(m, unit as DistanceUnit))} ${unit === "yd" ? tc("yards") : tc("meters")}`;
  const vsPar = score.strokes ? score.strokes - score.par : null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-augusta-deep text-cream" role="dialog" aria-modal="true" aria-label={`${t("hole")} ${holeNumber}`}>
      <div className="relative min-h-0 flex-1">
        {fit.length >= 2 ? (
          <GolfMap
            key={holeNumber}
            className="absolute inset-0"
            showControls={false}
            compactAttribution
            initialCenter={centroid ?? fit[0]!}
            initialZoom={17}
            initialFit={fit}
            initialBearing={bearing}
            fitPadding={{ top: 110, bottom: 40, left: 40, right: 40 }}
            fitMaxZoom={19}
            markers={markers}
            polygons={polygons}
            lines={lines}
          />
        ) : null}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-augusta-deep/85 to-transparent" aria-hidden />

        {/* Arriba: hoyo anterior/siguiente y cerrar */}
        <header className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button
            onClick={onClose}
            aria-label={t("back")}
            className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-gold text-ink shadow-lg active:brightness-90"
          >
            <IconClose width={20} height={20} strokeWidth={2.4} />
          </button>
          <div className="flex min-w-0 flex-1 items-center justify-center gap-1 rounded-[18px] border border-cream/10 bg-augusta-deep/70 p-1 backdrop-blur-md">
            <button
              onClick={() => prev != null && onNavigate(prev)}
              disabled={prev == null}
              aria-label={`${t("hole")} ${prev ?? ""}`}
              className="flex size-10 items-center justify-center rounded-[12px] active:bg-black/30 disabled:opacity-30"
            >
              <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
            </button>
            <div className="flex min-w-0 flex-1 flex-col items-center">
              <span className="font-display text-xl font-bold leading-tight">
                {t("hole")} {holeNumber}
              </span>
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-cream/85">
                {t("par")} {hole?.par ?? score.par}
              </span>
            </div>
            <button
              onClick={() => next != null && onNavigate(next)}
              disabled={next == null}
              aria-label={`${t("hole")} ${next ?? ""}`}
              className="flex size-10 items-center justify-center rounded-[12px] active:bg-black/30 disabled:opacity-30"
            >
              <IconChevronRight width={20} height={20} strokeWidth={2.4} />
            </button>
          </div>
          <span className="w-11 shrink-0" aria-hidden />
        </header>
      </div>

      {/* Abajo: score del hoyo y distancia de cada golpe */}
      <section className="flex max-h-[45%] flex-col gap-3 overflow-y-auto rounded-t-[24px] bg-augusta px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        <div className="grid grid-cols-3 gap-2">
          <ReviewStat label={t("strokes")} value={score.strokes ? String(score.strokes) : "—"} />
          <ReviewStat label={t("vsPar")} value={vsPar == null ? "—" : vsPar === 0 ? "E" : vsPar > 0 ? `+${vsPar}` : `−${-vsPar}`} gold />
          <ReviewStat label={t("putts")} value={score.strokes ? String(score.putts) : "—"} />
        </div>
        {legs.length ? (
          <ol className="flex flex-col">
            {legs.map((l, i) => (
              <li key={i} className="flex items-center gap-3 border-b border-cream/10 py-2.5 last:border-0">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-gold text-xs font-extrabold text-ink">
                  {i + 1}
                </span>
                <span className="flex-1 text-[15px]">
                  {t("shotN", { n: i + 1 })}
                  {l.toGreen ? <span className="text-cream/70"> · {t("toGreenCenter")}</span> : null}
                </span>
                <span className="text-lg font-extrabold tabular">
                  {l.toGreen ? "≈ " : ""}
                  {fmt(l.meters)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="py-2 text-center font-display text-base italic text-cream/80">{t("noShotsMarked")}</p>
        )}
      </section>
    </div>
  );
}

function ReviewStat({ label, value, gold = false }: { label: string; value: string; gold?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[14px] bg-black/20 px-3 py-2">
      <span className={`text-[10px] font-bold uppercase tracking-[0.18em] ${gold ? "text-gold" : "text-cream/80"}`}>{label}</span>
      <span className={`text-2xl font-extrabold leading-none tabular ${gold ? "text-gold" : ""}`}>{value}</span>
    </div>
  );
}
