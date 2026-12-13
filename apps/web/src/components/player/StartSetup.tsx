"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { allowedStartHoles, TEE_COLORS, type TeeColor } from "@golps/core";
import { UnitToggle } from "@/components/player/UnitToggle";
import { Button } from "@/components/ui/Button";
import { IconCheck } from "@/components/ui/Icons";
import { TEE_STYLE, useTee } from "@/lib/player/tees";
import { useUnit } from "@/lib/player/useUnit";

/** Configuración de la ronda (hoyo de salida, tee y unidades) y botón para empezar. */
export function StartSetup({
  holesCount,
  starting,
  onStart,
}: {
  holesCount: 9 | 18;
  starting: boolean;
  onStart: (opts: { startHole: number; tee: TeeColor }) => void;
}) {
  const t = useTranslations("player");
  const [startHole, setStartHole] = useState(1);
  const [tee, setTee] = useTee();
  const [unit, setUnit] = useUnit();

  const holes = allowedStartHoles(holesCount);

  const label = "text-xs font-bold uppercase tracking-[0.2em] text-cream/80";

  return (
    <div className="flex flex-1 flex-col gap-6 [@media(max-height:640px)]:gap-4">
        {holes.length > 1 ? (
          <section className="flex flex-col gap-2">
            <h3 className={label}>{t("startHole")}</h3>
            {/* El 1 y el 10 (salidas habituales) con borde dorado */}
            <div className="grid grid-cols-6 gap-1.5">
              {holes.map((n) => (
                <button
                  key={n}
                  onClick={() => setStartHole(n)}
                  aria-pressed={startHole === n}
                  aria-label={t("startHoleN", { n })}
                  className={`h-11 rounded-[12px] text-lg font-bold tabular [@media(max-height:640px)]:h-10 ${n === 1 || n === 10 ? "border-2 border-gold" : startHole === n ? "" : "border-[1.5px] border-cream/35"} ${startHole === n ? "bg-cream text-ink" : "text-cream"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <section className="flex flex-col gap-2">
          <h3 className={label}>{t("tee")}</h3>
          <div className="grid grid-cols-2 gap-2">
            {TEE_COLORS.map((c) => {
              const s = TEE_STYLE[c];
              const on = tee === c;
              return (
                <button
                  key={c}
                  onClick={() => setTee(c)}
                  aria-pressed={on}
                  className={`flex h-14 items-center justify-center gap-2 rounded-[16px] border-2 text-lg font-bold [@media(max-height:640px)]:h-11 ${on ? "ring-[3px] ring-gold ring-offset-2 ring-offset-augusta" : ""}`}
                  style={{ background: s.bg, color: s.fg, borderColor: c === "black" ? "rgba(246,241,225,0.35)" : s.bg }}
                >
                  {on ? <IconCheck width={18} height={18} strokeWidth={2.6} /> : null}
                  {t(`tees.${c}`)}
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex items-center justify-between gap-3">
          <h3 className={label}>{t("units")}</h3>
          <UnitToggle unit={unit} onChange={setUnit} tone="dark" />
        </section>

        <Button
          variant="gold"
          className="mt-auto h-[60px] font-display text-[22px] [@media(max-height:640px)]:h-[52px]"
          disabled={starting}
          onClick={() => onStart({ startHole: holes.includes(startHole) ? startHole : 1, tee })}
        >
          {t("begin")}
        </Button>
    </div>
  );
}
