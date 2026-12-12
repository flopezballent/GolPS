"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { allowedStartHoles, TEE_COLORS, type TeeColor } from "@golps/core";
import { UnitToggle } from "@/components/player/UnitToggle";
import { Button } from "@/components/ui/Button";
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

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-labelledby="start-sheet-title">
      <button className="absolute inset-0 bg-black/50" aria-label={t("back")} onClick={onClose} />
      <div className="relative mx-auto flex w-full max-w-md flex-col gap-5 rounded-t-3xl bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl">
        <span className="mx-auto h-1.5 w-10 rounded-full bg-neutral-300" aria-hidden />
        <div className="flex items-center justify-between">
          <h2 id="start-sheet-title" className="text-2xl font-black">
            {t("setupTitle")}
          </h2>
          <button onClick={onClose} aria-label={t("back")} className="flex size-11 items-center justify-center rounded-xl text-2xl font-black text-muted">
            ✕
          </button>
        </div>

        {holes.length > 1 ? (
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted">{t("startHole")}</h3>
            <div className="grid grid-cols-2 gap-2">
              {holes.map((n) => (
                <button
                  key={n}
                  onClick={() => setStartHole(n)}
                  aria-pressed={startHole === n}
                  className={`min-h-14 rounded-xl border-2 border-ink text-xl font-black ${startHole === n ? "bg-ink text-white" : "bg-white"}`}
                >
                  {t("startHoleN", { n })}
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-muted">{t("tee")}</h3>
          <div className="grid grid-cols-2 gap-2">
            {TEE_COLORS.map((c) => {
              const s = TEE_STYLE[c];
              const on = tee === c;
              return (
                <button
                  key={c}
                  onClick={() => setTee(c)}
                  aria-pressed={on}
                  className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 text-lg font-black ${on ? "ring-4 ring-cyan-400" : ""}`}
                  style={{ background: s.bg, color: s.fg, borderColor: c === "white" ? "#111" : s.bg }}
                >
                  {on ? "✓ " : ""}
                  {t(`tees.${c}`)}
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-muted">{t("units")}</h3>
          <UnitToggle unit={unit} onChange={setUnit} />
        </section>

        <Button size="xl" className="min-h-16 text-2xl" disabled={starting} onClick={() => onStart({ startHole: holes.includes(startHole) ? startHole : 1, tee })}>
          {t("begin")}
        </Button>
      </div>
    </div>
  );
}
