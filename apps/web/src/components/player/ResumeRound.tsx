"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { Round } from "@golps/core";
import { getCurrentRoundId, loadRound } from "@/lib/player/store";

/** Acceso rápido a la ronda sin terminar guardada en el dispositivo. */
export function ResumeRound() {
  const t = useTranslations("home");
  const [round, setRound] = useState<Round | null>(null);

  useEffect(() => {
    const id = getCurrentRoundId();
    if (!id) return;
    let alive = true;
    loadRound(id).then((r) => {
      if (alive && r?.status === "in_progress") setRound(r);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!round) return null;
  return (
    <Link
      href={`/round/${round.id}`}
      className="flex min-h-20 items-center justify-between gap-3 rounded-xl border-2 border-brand bg-brand-light px-4 py-3"
    >
      <span className="flex flex-col">
        <span className="text-sm font-bold uppercase text-brand-dark">{t("resumeTitle")}</span>
        <span className="text-lg font-bold">{t("resumeBody", { course: round.course.name, hole: round.currentHole })}</span>
      </span>
      <span className="text-lg font-black text-brand-dark">{t("resume")} →</span>
    </Link>
  );
}
