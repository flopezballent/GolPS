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
              className={`flex min-h-[72px] items-center gap-3 rounded-[20px] px-4 py-3 ${live ? "bg-cream text-ink" : "border border-cream/25 active:bg-black/10"}`}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                {showCourse ? <span className="truncate font-display text-lg font-bold leading-tight">{r.courseName}</span> : null}
                <span className={`truncate text-sm capitalize ${live ? "text-muted" : "text-cream/75"} ${showCourse ? "" : "font-semibold"}`}>
                  {dateFmt.format(r.startedAt)} · {timeFmt.format(r.startedAt)}
                </span>
                <span className={`truncate text-sm ${live ? "font-semibold text-augusta" : "text-cream/75"}`}>
                  {detail}
                  {signedIn && r.where === "local" ? <span className={live ? "text-muted" : "text-gold"}> · {t("pendingSync")}</span> : null}
                </span>
              </span>
              {s.holesPlayed ? (
                <span className={`shrink-0 text-2xl font-extrabold tracking-tight tabular ${live ? "text-ink" : vsPar <= 0 ? "text-gold" : ""}`}>{formatVsPar(vsPar)}</span>
              ) : null}
              <span className={`shrink-0 text-sm font-bold ${live ? "text-augusta" : "text-cream"}`}>{live ? t("continue") : t("view")} →</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
