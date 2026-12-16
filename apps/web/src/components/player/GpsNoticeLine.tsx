"use client";

import { useTranslations } from "next-intl";
import type { GpsNotice } from "@golps/core";

/** Línea chica con un punto ámbar: aviso sutil de ubicación imprecisa o desactualizada. */
export function GpsNoticeLine({ notice, className = "" }: { notice: GpsNotice | null; className?: string }) {
  const t = useTranslations("gps");
  if (!notice) return null;
  const text =
    notice.kind === "stale" ? t("stale") : notice.kind === "warming" ? t("warming") : t("weak", { accuracy: notice.accuracyM });
  // En pantallas bajas (iPhone SE) va un texto corto de una línea para no achicar las distancias.
  const short =
    notice.kind === "stale" ? t("staleShort") : notice.kind === "warming" ? t("warmingShort") : t("weakShort", { accuracy: notice.accuracyM });
  return (
    <span role="status" className={`flex items-center gap-1.5 text-[11px] font-semibold leading-tight text-cream/85 ${className}`}>
      <span className={`size-2 shrink-0 rounded-full bg-gold ${notice.kind === "weak" ? "" : "animate-pulse"}`} aria-hidden />
      <span className="[@media(max-height:640px)]:hidden">{text}</span>
      <span className="hidden whitespace-nowrap [@media(max-height:640px)]:inline">{short}</span>
    </span>
  );
}
