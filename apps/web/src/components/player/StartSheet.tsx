"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { allowedStartHoles, TEE_COLORS, type TeeColor } from "@golps/core";
import { UnitToggle } from "@/components/player/UnitToggle";
import { Button } from "@/components/ui/Button";
import { IconCheck, IconClose } from "@/components/ui/Icons";
import { TEE_STYLE, useTee } from "@/lib/player/tees";
import { useUnit } from "@/lib/player/useUnit";

/** Panel inferior para configurar la ronda: hoyo de salida, tee y unidades. */
export function StartSheet({
  holesCount,
  starting,
  onStart,
  onClose,
}: {
  holesCount: 9 | 18;
  starting: boolean;
  onStart: (opts: { startHole: number; tee: TeeColor }) => void;
  onClose: () => void;
}) {
  const t = useTranslations("player");
  const [startHole, setStartHole] = useState(1);
  const [tee, setTee] = useTee();
  const [unit, setUnit] = useUnit();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const holes = allowedStartHoles(holesCount);

  const label = "text-xs font-bold uppercase tracking-[0.2em] text-cream/80";

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-labelledby="start-sheet-title">
      <button className="absolute inset-0 bg-black/55" aria-label={t("back")} onClick={onClose} />
      <div className="relative mx-auto flex max-h-[100dvh] w-full max-w-md flex-col gap-5 overflow-y-auto [@media(max-height:640px)]:gap-3 rounded-t-[28px] bg-augusta-deep px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-cream shadow-2xl">
        <span className="mx-auto h-1.5 w-10 rounded-full bg-cream/30" aria-hidden />
        <div className="flex items-center justify-between">
          <h2 id="start-sheet-title" className="font-display text-[28px] font-bold leading-tight">
            {t("setupTitle")}
          </h2>
          <button onClick={onClose} aria-label={t("back")} className="flex size-11 items-center justify-center rounded-[14px] bg-black/20">
            <IconClose width={20} height={20} strokeWidth={2.4} />
          </button>
        </div>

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
                  className={`flex h-14 items-center justify-center gap-2 rounded-[16px] border-2 text-lg font-bold [@media(max-height:640px)]:h-11 ${on ? "ring-[3px] ring-gold ring-offset-2 ring-offset-augusta-deep" : ""}`}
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
          className="h-[60px] font-display text-[22px] [@media(max-height:640px)]:h-[52px]"
          disabled={starting}
          onClick={() => onStart({ startHole: holes.includes(startHole) ? startHole : 1, tee })}
        >
          {t("begin")}
        </Button>
      </div>
    </div>
  );
}
