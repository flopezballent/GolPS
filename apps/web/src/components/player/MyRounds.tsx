"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { formatVsPar, roundStats } from "@golps/core";
import { ButtonLink } from "@/components/ui/Button";
import { IconChevronLeft } from "@/components/ui/Icons";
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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-2">
        <Link href="/" aria-label={t("back")} className="flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-ink">
          <IconChevronLeft width={28} height={28} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-black leading-tight">{t("myRounds")}</h1>
          {session ? <p className="truncate text-sm text-muted">{session.email}</p> : null}
        </div>
      </header>

      {session === null ? (
        <div className="flex flex-col gap-3 rounded-2xl border-2 border-brand bg-brand-light p-4">
          <p className="font-bold">{t("signInPitch")}</p>
          <p className="text-sm text-muted">{t("signInPitchDetail")}</p>
          <ButtonLink href={`/login?next=${next}`} size="lg">
            {t("signIn")}
          </ButtonLink>
        </div>
      ) : null}

      {offline ? <p className="rounded-xl bg-amber-50 p-3 text-sm font-medium text-warn">{t("offlineHistory")}</p> : null}

      {stats && stats.rounds > 0 ? (
        <section className="grid grid-cols-2 gap-2">
          <Stat label={t("statRounds")} value={String(stats.rounds)} />
          <Stat label={t("statAvg18")} value={stats.avgScore18 != null ? stats.avgScore18.toLocaleString("es-AR") : "—"} />
          <Stat label={t("statBest18")} value={stats.best18 != null ? String(stats.best18) : "—"} />
          <Stat
            label={t("statAvgVsPar")}
            value={stats.avgVsPar != null ? formatVsPar(stats.avgVsPar).replace(".", ",") : "—"}
          />
          <Stat
            label={t("statPutts")}
            value={stats.avgPuttsPerHole != null ? stats.avgPuttsPerHole.toLocaleString("es-AR") : "—"}
            wide
          />
        </section>
      ) : null}

      {items === null ? (
        <ul className="flex flex-col gap-2" aria-busy>
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-20 animate-pulse rounded-xl bg-neutral-200" />
          ))}
        </ul>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <p className="text-lg text-muted">{t("noRoundsYet")}</p>
          <ButtonLink href="/play" size="lg">
            {t("newRound")}
          </ButtonLink>
        </div>
      ) : (
        <HistoryList items={items} showCourse signedIn={!!session} />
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
          <button className="min-h-11 px-3 text-sm font-medium text-muted underline">{t("signOutLink")}</button>
        </form>
      ) : null}
    </main>
  );
}

function Stat({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={`flex flex-col rounded-xl border-2 border-line bg-white px-3 py-2 ${wide ? "col-span-2" : ""}`}>
      <span className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</span>
      <span className="text-2xl font-black tabular">{value}</span>
    </div>
  );
}
