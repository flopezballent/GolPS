"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { formatVsPar } from "@golps/core";
import { IconTrash } from "@/components/ui/Icons";
import type { HistoryItem } from "@/lib/player/history";
import { SwipeRow } from "./SwipeRow";

/**
 * Lista de rondas (en curso primero). `showCourse`: mostrar el nombre de la cancha.
 * Deslizando una ronda hacia la izquierda aparece "Eliminar".
 */
export function HistoryList({
  items,
  showCourse = false,
  signedIn,
  onDelete,
}: {
  items: HistoryItem[];
  showCourse?: boolean;
  signedIn: boolean;
  onDelete: (id: string) => void;
}) {
  const t = useTranslations("player");
  const [openId, setOpenId] = useState<string | null>(null);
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
            <SwipeRow
              open={openId === r.id}
              onOpenChange={(o) => setOpenId(o ? r.id : null)}
              action={
                <button
                  onClick={() => {
                    setOpenId(null);
                    onDelete(r.id);
                  }}
                  tabIndex={openId === r.id ? 0 : -1}
                  className="flex flex-1 flex-col items-center justify-center gap-1 bg-burgundy text-sm font-bold text-cream active:brightness-90"
                >
                  <IconTrash width={20} height={20} strokeWidth={2.2} />
                  {t("deleteRound")}
                </button>
              }
            >
            <Link
              href={`/round/${r.id}`}
              draggable={false}
              className={`flex min-h-[72px] select-none items-center gap-3 rounded-[20px] px-4 py-3 ${live ? "bg-cream text-ink" : "border border-cream/25 bg-augusta active:bg-augusta-dark"}`}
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
            </SwipeRow>
          </li>
        );
      })}
    </ul>
  );
}
