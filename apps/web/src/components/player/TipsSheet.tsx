"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { IconClose, IconTip } from "@/components/ui/Icons";

/** Tips del club para el hoyo: hoja desde abajo con el texto y "Cerrar". */
export function TipsSheet({ holeNumber, tips, onClose }: { holeNumber: number; tips: string; onClose: () => void }) {
  const t = useTranslations("player");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end" role="dialog" aria-modal="true" aria-labelledby="tips-title">
      <button className="absolute inset-0 bg-black/55" aria-label={t("close")} onClick={onClose} />
      <div className="relative mx-auto flex max-h-[80dvh] w-full max-w-md flex-col gap-4 rounded-t-[28px] bg-augusta-deep px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 text-cream shadow-2xl">
        <span className="mx-auto h-1.5 w-10 rounded-full bg-cream/30" aria-hidden />
        <div className="flex items-center justify-between gap-3">
          <h2 id="tips-title" className="flex items-center gap-2 font-display text-[26px] font-bold leading-tight">
            <IconTip width={24} height={24} strokeWidth={2} className="shrink-0 text-gold" />
            {t("tipsOf", { hole: holeNumber })}
          </h2>
          <button onClick={onClose} aria-label={t("close")} className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20">
            <IconClose width={20} height={20} strokeWidth={2.4} />
          </button>
        </div>
        <p className="min-h-0 overflow-y-auto whitespace-pre-line text-[17px] leading-relaxed text-cream/95">{tips}</p>
        <button onClick={onClose} className="h-14 shrink-0 rounded-[16px] bg-gold font-display text-xl font-bold text-ink active:brightness-90">
          {t("close")}
        </button>
      </div>
    </div>
  );
}
