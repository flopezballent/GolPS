"use client";

import { accuracyLevel, metersTo, type DistanceUnit } from "@golps/core";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export interface HoleDistancesProps {
  holeNumber: number;
  par: number;
  /** Distancias en metros (null si falta el punto o no hay posición). */
  distances: { front: number | null; center: number | null; back: number | null };
  unit: DistanceUnit;
  accuracyM: number | null;
  /** Versión reducida (p. ej. superpuesta sobre el mapa). */
  compact?: boolean;
  /** Reemplaza la fila "Hoyo N · Par X" (p. ej. cuando el hoyo ya se ve en otra barra). */
  header?: ReactNode;
  /** Oculta el indicador de precisión GPS (p. ej. en la simulación del panel). */
  hideAccuracy?: boolean;
}

const fmt = (m: number | null, unit: DistanceUnit) => (m == null ? "—" : String(Math.round(metersTo(m, unit))));

/** Pantalla principal del jugador: tres distancias grandes, legibles al sol. */
export function HoleDistances({
  holeNumber,
  par,
  distances,
  unit,
  accuracyM,
  compact = false,
  header,
  hideAccuracy = false,
}: HoleDistancesProps) {
  const t = useTranslations();
  const level = accuracyM == null ? null : accuracyLevel(accuracyM);
  const levelClass = { good: "bg-augusta text-cream", fair: "bg-gold text-ink", poor: "bg-burgundy text-cream" };
  const unitLabel = unit === "yd" ? t("common.yards") : t("common.meters");

  return (
    <div
      className={`flex flex-col rounded-[22px] border border-cream/10 bg-augusta-deep/90 text-cream shadow-lg backdrop-blur-md ${compact ? "gap-1 p-3" : "gap-2 p-4"}`}
    >
      {header ?? (
        <div className="flex items-center justify-between">
          <span className="font-display text-2xl font-bold">{t("hole.title", { number: holeNumber })}</span>
          <span className="font-display text-2xl font-bold">
            {t("hole.par")} {par}
          </span>
        </div>
      )}
      <Row label={t("distances.back")} value={fmt(distances.back, unit)} unit={unitLabel} size={compact ? "text-3xl" : "text-5xl"} />
      <Row label={t("distances.center")} value={fmt(distances.center, unit)} unit={unitLabel} size={compact ? "text-6xl" : "text-8xl"} gold />
      <Row label={t("distances.front")} value={fmt(distances.front, unit)} unit={unitLabel} size={compact ? "text-3xl" : "text-5xl"} />
      {hideAccuracy ? null : (
        <div className="flex justify-end">
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${level ? levelClass[level] : "bg-black/30"}`}>
            {accuracyM == null ? t("distances.noGps") : t("distances.accuracy", { accuracy: Math.round(accuracyM) })}
          </span>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, unit, size, gold = false }: { label: string; value: string; unit: string; size: string; gold?: boolean }) {
  return (
    <div className="flex items-baseline justify-between border-b border-cream/15 py-1 last:border-0">
      <span className={`text-sm font-bold uppercase tracking-[0.18em] ${gold ? "text-gold" : "text-cream/80"}`}>{label}</span>
      <span className={`${size} font-extrabold leading-none tracking-[-0.02em] tabular ${gold ? "text-gold" : ""}`}>
        {value}
        <span className={`ml-1 text-base font-bold ${gold ? "text-gold" : "text-cream/70"}`}>{unit}</span>
      </span>
    </div>
  );
}
