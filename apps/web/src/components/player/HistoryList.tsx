"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { formatVsPar } from "@golps/core";
import type { HistoryItem } from "@/lib/player/history";

/** Lista de rondas (en curso primero). `showCourse`: mostrar el nombre de la cancha. */
export function HistoryList({ items, showCourse = false, signedIn }: { items: HistoryItem[]; showCourse?: boolean; signedIn: boolean }) {
  const t = useTranslations("player");
  const dateFmt = new Intl.DateTimeFormat("es-AR", { weekday: "short", day: "numeric", month: "short" });
  const timeFmt = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  return (
    <ul className="flex flex-col gap-2">
      {items.map((r) => {
        const live = r.status === "in_progress";
        const s = r.summary;
        const vsPar = s.strokes - s.parPlayed;
        const vsTone = vsPar < 0 ? "text-brand" : vsPar > 0 ? "text-danger" : "text-ink";
        const detail = live
          ? [t("inProgress"), r.currentHole ? t("atHole", { hole: r.currentHole }) : null, s.holesPlayed ? t("strokesCount", { strokes: s.strokes }) : null]
              .filter(Boolean)
              .join(" · ")
          : s.holesPlayed
            ? t("roundSummary", { holes: s.holesPlayed, strokes: s.strokes })
            : t("roundNoScore");
        return (
          <li key={r.id}>
            <Link
              href={`/round/${r.id}`}
              className={`flex min-h-16 items-center gap-3 rounded-xl border-2 px-3 py-2 active:bg-neutral-100 ${live ? "border-brand bg-brand-light" : "border-line bg-white"}`}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                {showCourse ? <span className="truncate text-base font-black">{r.courseName}</span> : null}
                <span className={`truncate text-sm capitalize ${showCourse ? "text-muted" : "font-bold"}`}>
                  {dateFmt.format(r.startedAt)} · {timeFmt.format(r.startedAt)}
                </span>
                <span className={`truncate text-sm ${live ? "font-bold text-brand-dark" : "text-muted"}`}>
                  {detail}
                  {signedIn && r.where === "local" ? <span className="text-warn"> · {t("pendingSync")}</span> : null}
                </span>
              </span>
              {s.holesPlayed ? <span className={`shrink-0 text-2xl font-black tabular ${vsTone}`}>{formatVsPar(vsPar)}</span> : null}
              <span className="shrink-0 text-sm font-black text-brand-dark">{live ? t("continue") : t("view")} →</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
