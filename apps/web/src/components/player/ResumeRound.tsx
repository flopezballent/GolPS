"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { Round } from "@golps/core";
import { getPlayerSession } from "@/lib/player/session";
import { getCurrentRoundId, isRoundOf, loadRound } from "@/lib/player/store";

/**
 * Acceso rápido a la ronda sin terminar guardada en el dispositivo.
 * `hiddenId`: ronda que se está eliminando (no se muestra).
 */
export function ResumeRound({ hiddenId = null }: { hiddenId?: string | null }) {
  const t = useTranslations("home");
  const [round, setRound] = useState<Round | null>(null);

  useEffect(() => {
    const id = getCurrentRoundId();
    if (!id) return;
    let alive = true;
    Promise.all([loadRound(id), getPlayerSession()]).then(([r, session]) => {
      if (alive && r?.status === "in_progress" && session && isRoundOf(r, session.userId)) setRound(r);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!round || round.id === hiddenId) return null;
  return (
    <Link href={`/round/${round.id}`} className="flex min-h-[72px] items-center justify-between gap-3 rounded-[20px] bg-cream px-4 py-3 text-ink">
      <span className="flex min-w-0 flex-col">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-augusta">{t("resumeTitle")}</span>
        <span className="truncate font-display text-lg font-bold">{t("resumeBody", { course: round.course.name, hole: round.currentHole })}</span>
      </span>
      <span className="shrink-0 text-base font-bold text-augusta">{t("resume")} →</span>
    </Link>
  );
}
