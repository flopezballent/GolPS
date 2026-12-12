"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { mergeHistory, type HistoryItem } from "@/lib/player/history";
import { fetchMyRounds } from "@/lib/player/remote";
import { usePlayerSession } from "@/lib/player/session";
import { listRoundsForCourse } from "@/lib/player/store";
import { onSyncChange, syncedIds } from "@/lib/player/sync";
import { HistoryList } from "./HistoryList";

/** Rondas jugadas en esta cancha: las del teléfono y, con cuenta, las de la nube. */
export function CourseRounds({ courseId }: { courseId: string }) {
  const t = useTranslations("player");
  const session = usePlayerSession();
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => onSyncChange(() => setTick((n) => n + 1)), []);

  useEffect(() => {
    if (session === undefined) return;
    let alive = true;
    (async () => {
      const local = await listRoundsForCourse(courseId).catch(() => []);
      const remote = session ? await fetchMyRounds(courseId) : null;
      const merged = mergeHistory(local, remote, await syncedIds(local));
      if (alive) setItems(merged);
    })();
    return () => {
      alive = false;
    };
  }, [courseId, session, tick]);

  if (!items || items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{t("yourRounds")}</h2>
        <p className="font-display text-sm italic text-cream/75">{session ? t("yourRoundsCloud") : t("yourRoundsHint")}</p>
      </div>
      <HistoryList items={items} signedIn={!!session} />
    </section>
  );
}
