"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { IconClose } from "@/components/ui/Icons";

/** Hoja para salir de la ronda desde el hoyo: terminarla o dejarla para seguir después. */
export function ExitSheet({ onCancel, onFinish, onLeave }: { onCancel: () => void; onFinish: () => void; onLeave: () => void }) {
  const t = useTranslations("player");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-labelledby="exit-sheet-title">
      <button className="absolute inset-0 bg-black/55" aria-label={t("keepPlaying")} onClick={onCancel} />
      <div className="relative mx-auto flex w-full max-w-md flex-col gap-4 rounded-t-[28px] bg-augusta-deep px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-cream shadow-2xl">
        <span className="mx-auto h-1.5 w-10 rounded-full bg-cream/30" aria-hidden />
        <div className="flex items-center justify-between">
          <h2 id="exit-sheet-title" className="font-display text-[28px] font-bold leading-tight">
            {t("exitTitle")}
          </h2>
          <button
            onClick={onCancel}
            aria-label={t("keepPlaying")}
            className="flex size-11 items-center justify-center rounded-[14px] bg-black/20"
          >
            <IconClose width={20} height={20} strokeWidth={2.4} />
          </button>
        </div>

        <button
          onClick={onFinish}
          className="flex min-h-16 flex-col items-center justify-center rounded-[16px] bg-gold px-4 py-2 text-ink active:brightness-90"
        >
          <span className="font-display text-xl font-bold">{t("exitFinish")}</span>
          <span className="text-[13px] font-medium text-ink/70">{t("exitFinishHint")}</span>
        </button>
        <button
          onClick={onLeave}
          className="flex min-h-16 flex-col items-center justify-center rounded-[16px] border-[1.5px] border-cream/60 px-4 py-2 active:bg-black/10"
        >
          <span className="text-[17px] font-semibold">{t("exitLater")}</span>
          <span className="text-[13px] text-cream/75">{t("exitLaterHint")}</span>
        </button>
        <button onClick={onCancel} className="h-12 text-base font-semibold text-cream/85">
          {t("keepPlaying")}
        </button>
      </div>
    </div>
  );
}
