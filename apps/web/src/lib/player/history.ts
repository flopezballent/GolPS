"use client";

import type { RoundSummaryDto } from "@golps/contracts";
import { totals, type Round, type RoundSummary } from "@golps/core";

export interface HistoryItem {
  id: string;
  courseId: string;
  courseName: string;
  startedAt: number;
  status: "in_progress" | "finished" | "abandoned";
  currentHole: number | null;
  summary: RoundSummary;
  /** "cloud": está en la cuenta; "local": solo en este teléfono (sin cuenta o pendiente de subir). */
  where: "cloud" | "local";
}

/** Junta rondas del dispositivo y de la cuenta (sin duplicar; manda la del dispositivo si es más nueva). */
export function mergeHistory(local: Round[], remote: RoundSummaryDto[] | null, syncedIds: Set<string>): HistoryItem[] {
  const byId = new Map<string, HistoryItem>();
  for (const r of remote ?? []) {
    byId.set(r.id, {
      id: r.id,
      courseId: r.courseId,
      courseName: r.courseName ?? "",
      startedAt: Date.parse(r.startedAt),
      status: r.status,
      currentHole: null,
      summary: { holesPlayed: r.holesPlayed, strokes: r.strokes, putts: r.putts, parPlayed: r.parPlayed, status: r.status === "finished" ? "finished" : "in_progress" },
      where: "cloud",
    });
  }
  for (const r of local) {
    const t = totals(r);
    byId.set(r.id, {
      id: r.id,
      courseId: r.course.id,
      courseName: r.course.name,
      startedAt: r.startedAt,
      status: r.status,
      currentHole: r.currentHole,
      summary: { holesPlayed: t.holesPlayed, strokes: t.strokes, putts: t.putts, parPlayed: t.parPlayed, status: r.status },
      // En el teléfono: "cloud" solo si su última versión ya se subió (si no, falta subir).
      where: syncedIds.has(r.id) ? "cloud" : "local",
    });
  }
  return [...byId.values()].sort(
    (a, b) => Number(b.status === "in_progress") - Number(a.status === "in_progress") || b.startedAt - a.startedAt,
  );
}
