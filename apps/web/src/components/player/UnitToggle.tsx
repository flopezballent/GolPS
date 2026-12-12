"use client";

import type { DistanceUnit } from "@golps/core";
import { useTranslations } from "next-intl";

export function UnitToggle({
  unit,
  onChange,
  size = "md",
  tone = "light",
}: {
  unit: DistanceUnit;
  onChange: (u: DistanceUnit) => void;
  size?: "sm" | "md";
  /** "dark": sobre fondo negro (seleccionado = blanco). */
  tone?: "light" | "dark";
}) {
  const on = tone === "dark" ? "bg-white text-ink" : "bg-ink text-white";
  const off = tone === "dark" ? "bg-transparent text-neutral-300" : "bg-white text-ink";
  const t = useTranslations("common");
  return (
    <div role="radiogroup" className={`inline-flex shrink-0 overflow-hidden border-2 ${tone === "dark" ? "border-white" : "border-ink"} ${size === "sm" ? "rounded-lg" : "rounded-xl"}`}>
      {(["yd", "m"] as const).map((u) => (
        <button
          key={u}
          role="radio"
          aria-checked={unit === u}
          onClick={() => onChange(u)}
          className={`font-bold ${size === "sm" ? "min-h-10 min-w-12 px-2 text-sm" : "min-h-12 min-w-14 px-3"} ${unit === u ? on : off}`}
        >
          {u === "yd" ? t("yards") : t("meters")}
        </button>
      ))}
    </div>
  );
}
