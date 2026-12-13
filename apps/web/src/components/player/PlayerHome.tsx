"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { formatVsPar, roundStats } from "@golps/core";
import { ButtonLink } from "@/components/ui/Button";
import { GolpsLogo, IconAlert, IconFlag, IconUser } from "@/components/ui/Icons";
import { deleteRoundEverywhere, pendingDeletes } from "@/lib/player/deletions";
import { mergeHistory, type HistoryItem } from "@/lib/player/history";
import { fetchMyRounds } from "@/lib/player/remote";
import { usePlayerSession } from "@/lib/player/session";
import { listRounds } from "@/lib/player/store";
import { onSyncChange, syncedIds, syncPending } from "@/lib/player/sync";
import { HistoryList } from "./HistoryList";
import { ResumeRound } from "./ResumeRound";

/** Tiempo para "Deshacer" después de eliminar una ronda. */
const UNDO_MS = 5000;

/**
 * Inicio del jugador con sesión: ronda en curso, nueva ronda, estadísticas e historial
 * (cuenta + teléfono). Arriba a la derecha, el acceso a la cuenta.
 */
export function PlayerHome() {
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
      const local = session ? await listRounds(session.userId).catch(() => []) : [];
      const remote = session ? await fetchMyRounds() : null;
      const deleted = pendingDeletes();
      const merged = mergeHistory(local, remote, await syncedIds(local)).filter((i) => !deleted.has(i.id));
      if (!alive) return;
      setOffline(!!session && remote === null);
      setItems(merged);
    })();
    return () => {
      alive = false;
    };
  }, [session, tick]);

  // Eliminar: la ronda se oculta enseguida y se borra a los pocos segundos (con "Deshacer").
  const [removing, setRemoving] = useState<string | null>(null);
  const removingRef = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const commitRemove = () => {
    clearTimeout(timer.current);
    const id = removingRef.current;
    removingRef.current = null;
    if (!id) return;
    setItems((list) => list?.filter((i) => i.id !== id) ?? null);
    setRemoving(null);
    void deleteRoundEverywhere(id);
  };
  function remove(id: string) {
    commitRemove(); // si había otra esperando, se confirma
    removingRef.current = id;
    setRemoving(id);
    timer.current = setTimeout(commitRemove, UNDO_MS);
  }
  function undoRemove() {
    clearTimeout(timer.current);
    removingRef.current = null;
    setRemoving(null);
  }
  // Si se sale de la pantalla durante "Deshacer", el borrado se confirma.
  useEffect(() => () => commitRemove(), []);

  const visible = items?.filter((i) => i.id !== removing) ?? null;
  const stats = visible ? roundStats(visible.map((i) => i.summary)) : null;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {/* Fija arriba al scrollear */}
      <header className="sticky top-0 z-20 -mx-5 bg-augusta px-5 pb-3 pt-[max(1.75rem,env(safe-area-inset-top))] shadow-[0_10px_14px_-14px_rgba(0,0,0,0.6)] flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-display text-2xl font-bold">
          <GolpsLogo size={32} />
          GolPS
        </span>
        <Link
          href="/cuenta"
          aria-label={t("account")}
          className="flex size-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-cream/40 bg-black/20 active:bg-black/30"
        >
          <IconUser width={22} height={22} strokeWidth={2} />
        </Link>
      </header>

      <h1 className="font-display text-[32px] font-bold leading-tight">{t("myRounds")}</h1>

      <ResumeRound hiddenId={removing} />
      <ButtonLink href="/play" variant="gold" className="h-[60px] font-display text-[22px]">
        <IconFlag width={20} height={20} strokeWidth={2.2} />
        {t("newRound")}
      </ButtonLink>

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

      {visible === null ? (
        <ul className="flex flex-col gap-2" aria-busy>
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-20 animate-pulse rounded-[20px] bg-black/20" />
          ))}
        </ul>
      ) : visible.length === 0 ? (
        <p className="py-6 text-center font-display text-lg italic text-cream/80">{t("noRoundsYet")}</p>
      ) : (
        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{t("history")}</h2>
          <HistoryList items={visible!} showCourse signedIn={!!session} onDelete={remove} />
        </section>
      )}

      {/* Acceso de clubes, discreto al final (el panel de cada club es otra entrada). */}
      <Link href="/admin" className="mt-auto self-center p-3 text-sm text-cream/70 underline underline-offset-4">
        {t("clubAccess")}
      </Link>
      {removing ? (
        <div
          role="status"
          className="fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-md px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <div className="flex w-full items-center justify-between gap-3 rounded-[16px] border border-cream/15 bg-augusta-deep px-4 py-2 shadow-2xl">
            <span className="text-[15px] font-semibold">{t("roundDeleted")}</span>
            <button onClick={undoRemove} className="h-10 rounded-[12px] px-2 text-[15px] font-bold text-gold underline underline-offset-2">
              {t("undo")}
            </button>
          </div>
        </div>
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
