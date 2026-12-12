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
  const levelClass = { good: "bg-brand text-white", fair: "bg-amber-400 text-black", poor: "bg-danger text-white" };
  const unitLabel = unit === "yd" ? t("common.yards") : t("common.meters");

  return (
    <div className={`flex flex-col rounded-2xl bg-black text-white ${compact ? "gap-1 p-3" : "gap-2 p-4"}`}>
      {header ?? (
        <div className="flex items-center justify-between">
          <span className="text-2xl font-black">{t("hole.title", { number: holeNumber })}</span>
          <span className="text-2xl font-black">
            {t("hole.par")} {par}
          </span>
        </div>
      )}
      <Row label={t("distances.back")} value={fmt(distances.back, unit)} unit={unitLabel} size={compact ? "text-3xl" : "text-5xl"} />
      <Row label={t("distances.center")} value={fmt(distances.center, unit)} unit={unitLabel} size={compact ? "text-6xl" : "text-8xl"} />
      <Row label={t("distances.front")} value={fmt(distances.front, unit)} unit={unitLabel} size={compact ? "text-3xl" : "text-5xl"} />
      {hideAccuracy ? null : (
        <div className="flex justify-end">
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${level ? levelClass[level] : "bg-neutral-600"}`}>
            {accuracyM == null ? t("distances.noGps") : t("distances.accuracy", { accuracy: Math.round(accuracyM) })}
          </span>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, unit, size }: { label: string; value: string; unit: string; size: string }) {
  return (
    <div className="flex items-baseline justify-between border-b border-neutral-700 py-1 last:border-0">
      <span className="text-lg font-bold uppercase tracking-wide text-neutral-300">{label}</span>
      <span className={`${size} font-black leading-none tabular`}>
        {value}
        <span className="ml-1 text-lg font-bold text-neutral-400">{unit}</span>
      </span>
    </div>
  );
}
