"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { formatVsPar, totals, type Round } from "@golps/core";
import { listRoundsForCourse } from "@/lib/player/store";

/** Rondas jugadas en esta cancha, guardadas en el dispositivo. */
export function CourseRounds({ courseId }: { courseId: string }) {
  const t = useTranslations("player");
  const [rounds, setRounds] = useState<Round[] | null>(null);

  useEffect(() => {
    let alive = true;
    listRoundsForCourse(courseId)
      .then((r) => alive && setRounds(r))
      .catch(() => alive && setRounds([]));
    return () => {
      alive = false;
    };
  }, [courseId]);

  if (!rounds || rounds.length === 0) return null;

  const dateFmt = new Intl.DateTimeFormat("es-AR", { weekday: "short", day: "numeric", month: "short" });
  const timeFmt = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  return (
    <section className="flex flex-col gap-2">
      <div>
        <h2 className="text-lg font-bold">{t("yourRounds")}</h2>
        <p className="text-xs text-muted">{t("yourRoundsHint")}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {rounds.map((r) => {
          const tot = totals(r);
          const live = r.status === "in_progress";
          const vsTone = tot.vsPar < 0 ? "text-brand" : tot.vsPar > 0 ? "text-danger" : "text-ink";
          // En curso: dónde va y cuántos golpes lleva. Terminada: hoyos jugados y total.
          const detail = live
            ? [t("inProgress"), t("atHole", { hole: r.currentHole }), tot.holesPlayed ? t("strokesCount", { strokes: tot.strokes }) : null]
                .filter(Boolean)
                .join(" · ")
            : tot.holesPlayed
              ? t("roundSummary", { holes: tot.holesPlayed, strokes: tot.strokes })
              : t("roundNoScore");
          return (
            <li key={r.id}>
              <Link
                href={`/round/${r.id}`}
                className={`flex min-h-16 items-center gap-3 rounded-xl border-2 px-3 py-2 active:bg-neutral-100 ${live ? "border-brand bg-brand-light" : "border-line bg-white"}`}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-bold capitalize">
                    {dateFmt.format(r.startedAt)} · {timeFmt.format(r.startedAt)}
                  </span>
                  <span className={`truncate text-sm ${live ? "font-bold text-brand-dark" : "text-muted"}`}>{detail}</span>
                </span>
                {tot.holesPlayed ? <span className={`shrink-0 text-2xl font-black tabular ${vsTone}`}>{formatVsPar(tot.vsPar)}</span> : null}
                <span className="shrink-0 text-sm font-black text-brand-dark">{live ? t("continue") : t("view")} →</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
