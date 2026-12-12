"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { coursePar, finishRound, formatVsPar, getScore, holeOf, totals, type Round } from "@golps/core";
import { IconChevronLeft } from "@/components/ui/Icons";
import { setCurrentRoundId } from "@/lib/player/store";
import { TeeDot } from "@/lib/player/tees";
import { SyncStatus } from "./SyncStatus";

/** Tarjeta de la ronda: golpes y putts por hoyo, ida/vuelta y total vs par. */
export function Scorecard({
  round,
  onClose,
  onGoToHole,
  onFinish,
}: {
  round: Round;
  /** Sin onClose = ronda terminada (la tarjeta es la pantalla final). */
  onClose?: () => void;
  onGoToHole: (n: number) => void;
  onFinish: (r: Round) => void;
}) {
  const t = useTranslations("player");
  const finished = round.status === "finished";
  const numbers = Array.from({ length: round.course.holesCount }, (_, i) => i + 1);
  const nines = round.course.holesCount === 18 ? [numbers.slice(0, 9), numbers.slice(9)] : [numbers];
  const tot = totals(round);

  function finish() {
    if (!confirm(t("finishConfirm"))) return;
    onFinish(finishRound(round, Date.now()));
    setCurrentRoundId(null);
  }

  const vsParTone = tot.vsPar < 0 ? "text-green-400" : tot.vsPar > 0 ? "text-red-400" : "text-white";

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black text-white">
      {/* ── Encabezado compacto ── */}
      <header className="flex items-center gap-2 px-2 pb-1 pt-[max(0.5rem,env(safe-area-inset-top))]">
        {onClose ? (
          <button
            onClick={onClose}
            aria-label={t("keepPlaying")}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-neutral-900 active:bg-neutral-700"
          >
            <IconChevronLeft width={26} height={26} />
          </button>
        ) : (
          <span className="size-11 shrink-0" aria-hidden />
        )}
        <div className="flex min-w-0 flex-1 items-baseline justify-center gap-2 pr-11">
          <h1 className="shrink-0 text-2xl font-black leading-none tracking-tight">{finished ? t("finished") : t("scorecard")}</h1>
          <p className="flex min-w-0 items-center gap-1.5 truncate text-sm font-bold text-neutral-400">
            {round.tee ? <TeeDot tee={round.tee} size={10} /> : null}
            <span className="truncate">
              {round.course.name}
              {round.tee ? ` · ${t("teeLabel", { tee: t(`tees.${round.tee}`) })}` : ""}
            </span>
          </p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {/* ── Resumen ── */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <Stat label={t("total")} value={tot.holesPlayed ? String(tot.strokes) : "—"} />
          <Stat label={t("vsPar")} value={tot.holesPlayed ? formatVsPar(tot.vsPar) : "—"} valueClass={tot.holesPlayed ? vsParTone : ""} />
          <Stat label={t("putts")} value={tot.holesPlayed ? String(tot.putts) : "—"} />
        </div>
        <p className="py-2 text-center text-xs font-medium text-neutral-500">{t("holesPlayed", { count: tot.holesPlayed })}</p>
        <div className="pb-3">
          <SyncStatus round={round} />
        </div>

        {/* ── Ida / vuelta ── */}
        {nines.map((nine, i) => {
          const sub = totals(round, nine);
          return (
            <table key={i} className="mb-3 w-full border-collapse overflow-hidden rounded-xl bg-neutral-900 text-center tabular">
              <thead>
                <tr className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  <th className="py-2 pl-3 text-left font-bold">{t("hole")}</th>
                  <th className="py-2 font-bold">{t("par")}</th>
                  <th className="py-2 font-bold">{t("strokes")}</th>
                  <th className="py-2 pr-3 font-bold">{t("putts")}</th>
                </tr>
              </thead>
              <tbody>
                {nine.map((n) => {
                  const s = getScore(round, n);
                  const par = holeOf(round, n)?.par ?? s.par;
                  const diff = s.strokes ? s.strokes - par : 0;
                  const current = n === round.currentHole && !finished;
                  return (
                    <tr
                      key={n}
                      onClick={finished ? undefined : () => onGoToHole(n)}
                      className={`border-t border-neutral-800 text-base ${finished ? "" : "cursor-pointer active:bg-neutral-800"} ${current ? "bg-neutral-800" : ""}`}
                    >
                      <td className={`py-2.5 pl-3 text-left font-black ${current ? "text-amber-300" : ""}`}>{n}</td>
                      <td className="py-2.5 text-neutral-400">{par}</td>
                      <td className={`py-2.5 font-black ${diff < 0 ? "text-green-400" : diff > 0 ? "text-red-400" : ""}`}>
                        {s.strokes || <span className="text-neutral-600">–</span>}
                      </td>
                      <td className="py-2.5 pr-3">{s.putts || <span className="text-neutral-600">–</span>}</td>
                    </tr>
                  );
                })}
                <tr className="border-t border-neutral-700 bg-neutral-800/60 text-sm font-black">
                  <td className="py-2.5 pl-3 text-left uppercase tracking-wider text-neutral-300">
                    {nines.length > 1 ? (i === 0 ? t("out") : t("in")) : t("total")}
                  </td>
                  <td className="py-2.5 text-neutral-400">{coursePar(round, nine)}</td>
                  <td className="py-2.5">{sub.holesPlayed ? sub.strokes : "–"}</td>
                  <td className="py-2.5 pr-3">{sub.holesPlayed ? sub.putts : "–"}</td>
                </tr>
              </tbody>
            </table>
          );
        })}
      </div>

      {/* ── Acciones ── */}
      <footer className="grid grid-cols-2 gap-2 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        {finished ? (
          <>
            <Link href="/" className="flex min-h-12 items-center justify-center rounded-xl border-2 border-neutral-600 text-base font-black active:bg-neutral-800">
              {t("home")}
            </Link>
            <Link href="/play" className="flex min-h-12 items-center justify-center rounded-xl bg-white text-base font-black text-ink active:bg-neutral-200">
              {t("newRound")}
            </Link>
          </>
        ) : (
          <>
            <button onClick={onClose} className="min-h-12 rounded-xl border-2 border-neutral-600 text-base font-black active:bg-neutral-800">
              {t("keepPlaying")}
            </button>
            <button onClick={finish} className="min-h-12 rounded-xl bg-white text-base font-black text-ink active:bg-neutral-200">
              {t("finish")}
            </button>
          </>
        )}
      </footer>
    </div>
  );
}

function Stat({ label, value, valueClass = "" }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="flex flex-col items-center rounded-xl bg-neutral-900 px-2 py-2">
      <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">{label}</span>
      <span className={`text-3xl font-black leading-tight tabular ${valueClass}`}>{value}</span>
    </div>
  );
}
