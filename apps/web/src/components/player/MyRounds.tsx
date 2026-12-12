"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { formatVsPar, roundStats } from "@golps/core";
import { ButtonLink } from "@/components/ui/Button";
import { IconAlert, IconChevronLeft } from "@/components/ui/Icons";
import { mergeHistory, type HistoryItem } from "@/lib/player/history";
import { fetchMyRounds } from "@/lib/player/remote";
import { usePlayerSession } from "@/lib/player/session";
import { listRounds } from "@/lib/player/store";
import { onSyncChange, syncedIds, syncPending } from "@/lib/player/sync";
import { HistoryList } from "./HistoryList";

/** "Mis rondas": estadísticas + historial (cuenta + teléfono). */
export function MyRounds() {
  const t = useTranslations("player");
  const session = usePlayerSession();
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => onSyncChange(() => setTick((n) => n + 1)), []);

  useEffect(() => {
    if (session === undefined) return;
    let alive = true;
    (async () => {
      if (session) await syncPending();
      const local = await listRounds().catch(() => []);
      const remote = session ? await fetchMyRounds() : null;
      const merged = mergeHistory(local, remote, await syncedIds(local));
      if (!alive) return;
      setOffline(!!session && remote === null);
      setItems(merged);
    })();
    return () => {
      alive = false;
    };
  }, [session, tick]);

  const stats = items ? roundStats(items.map((i) => i.summary)) : null;
  const next = encodeURIComponent("/");

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.75rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-3.5">
        <Link href="/" aria-label={t("back")} className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20">
          <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[32px] font-bold leading-tight">{t("myRounds")}</h1>
          {session ? <p className="truncate text-sm text-cream/75">{session.email}</p> : null}
        </div>
      </header>

      {session === null ? (
        <div className="flex flex-col gap-3 rounded-[20px] bg-cream p-5 text-ink">
          <p className="font-display text-[22px] font-bold leading-tight">{t("signInPitch")}</p>
          <p className="text-sm text-muted">{t("signInPitchDetail")}</p>
          <ButtonLink href={`/login?next=${next}`} variant="gold" className="h-14 text-lg">
            {t("signIn")}
          </ButtonLink>
        </div>
      ) : null}

      {offline ? (
        <p className="flex items-start gap-2 rounded-[16px] bg-black/20 p-3 text-sm">
          <IconAlert width={18} height={18} strokeWidth={2} className="mt-0.5 shrink-0 text-gold" />
          {t("offlineHistory")}
        </p>
      ) : null}

      {stats && stats.rounds > 0 ? (
        <section className="grid grid-cols-2 gap-2">
          <Stat label={t("statRounds")} value={String(stats.rounds)} />
          <Stat label={t("statAvg18")} value={stats.avgScore18 != null ? stats.avgScore18.toLocaleString("es-AR") : "—"} />
          <Stat label={t("statBest18")} value={stats.best18 != null ? String(stats.best18) : "—"} gold />
          <Stat label={t("statAvgVsPar")} value={stats.avgVsPar != null ? formatVsPar(stats.avgVsPar).replace(".", ",") : "—"} />
          <Stat label={t("statPutts")} value={stats.avgPuttsPerHole != null ? stats.avgPuttsPerHole.toLocaleString("es-AR") : "—"} wide />
        </section>
      ) : null}

      {items === null ? (
        <ul className="flex flex-col gap-2" aria-busy>
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-20 animate-pulse rounded-[20px] bg-black/20" />
          ))}
        </ul>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-8 text-center">
          <p className="font-display text-lg italic text-cream/80">{t("noRoundsYet")}</p>
          <ButtonLink href="/play" variant="gold" className="h-14 px-8 text-lg">
            {t("newRound")}
          </ButtonLink>
        </div>
      ) : (
        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{t("history")}</h2>
          <HistoryList items={items} showCourse signedIn={!!session} />
        </section>
      )}

      {/* Cerrar sesión: discreto y al final, para no confundirlo con "salir de la pantalla". */}
      {session ? (
        <form
          action="/auth/signout"
          method="post"
          className="mt-4 flex justify-center"
          onSubmit={(e) => {
            if (!confirm(t("signOutConfirm"))) e.preventDefault();
          }}
        >
          <button className="min-h-11 px-3 text-sm text-cream/70 underline underline-offset-4">{t("signOutLink")}</button>
        </form>
      ) : null}
    </main>
  );
}

function Stat({ label, value, wide = false, gold = false }: { label: string; value: string; wide?: boolean; gold?: boolean }) {
  return (
    <div className={`flex flex-col gap-0.5 rounded-[16px] bg-black/20 px-3.5 py-3 ${wide ? "col-span-2" : ""}`}>
      <span className={`text-[11px] font-bold uppercase tracking-[0.18em] ${gold ? "text-gold" : "text-cream/80"}`}>{label}</span>
      <span className={`text-[30px] font-extrabold leading-none tracking-tight tabular ${gold ? "text-gold" : ""}`}>{value}</span>
    </div>
  );
}
