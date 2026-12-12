"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { coursePar, finishRound, formatVsPar, getScore, holeOf, totals, type Round } from "@golps/core";
import { setCurrentRoundId } from "@/lib/player/store";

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

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-white text-ink">
      <header className="flex items-center justify-between gap-3 border-b-2 border-ink px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <h1 className="text-2xl font-black">{finished ? t("finished") : t("scorecard")}</h1>
          <p className="truncate text-sm text-muted">{round.course.name}</p>
        </div>
        {onClose ? (
          <button onClick={onClose} aria-label={t("keepPlaying")} className="flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-ink text-2xl font-black">
            ✕
          </button>
        ) : null}
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {/* Resumen */}
        <div className="mb-4 grid grid-cols-3 gap-2 text-center">
          <Stat label={t("total")} value={tot.holesPlayed ? String(tot.strokes) : "—"} />
          <Stat
            label={t("vsPar")}
            value={tot.holesPlayed ? formatVsPar(tot.vsPar) : "—"}
            tone={tot.vsPar < 0 ? "good" : tot.vsPar > 0 ? "bad" : undefined}
          />
          <Stat label={t("putts")} value={tot.holesPlayed ? String(tot.putts) : "—"} />
        </div>
        <p className="mb-4 text-center text-sm text-muted">{t("holesPlayed", { count: tot.holesPlayed })}</p>

        {nines.map((nine, i) => {
          const sub = totals(round, nine);
          return (
            <table key={i} className="mb-4 w-full border-collapse text-center tabular">
              <thead>
                <tr className="bg-ink text-white">
                  <th className="py-2 text-left pl-3 font-bold">{t("hole")}</th>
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
                  return (
                    <tr
                      key={n}
                      onClick={finished ? undefined : () => onGoToHole(n)}
                      className={`border-b border-line text-lg ${finished ? "" : "cursor-pointer active:bg-neutral-100"} ${n === round.currentHole && !finished ? "bg-brand-light" : ""}`}
                    >
                      <td className="py-2.5 pl-3 text-left font-black">{n}</td>
                      <td className="py-2.5 text-muted">{par}</td>
                      <td className={`py-2.5 font-black ${diff < 0 ? "text-brand" : diff > 0 ? "text-danger" : ""}`}>{s.strokes || "–"}</td>
                      <td className="py-2.5 pr-3">{s.putts || "–"}</td>
                    </tr>
                  );
                })}
                <tr className="bg-neutral-100 font-black">
                  <td className="py-2.5 pl-3 text-left">{nines.length > 1 ? (i === 0 ? t("out") : t("in")) : t("total")}</td>
                  <td className="py-2.5">{coursePar(round, nine)}</td>
                  <td className="py-2.5">{sub.holesPlayed ? sub.strokes : "–"}</td>
                  <td className="py-2.5 pr-3">{sub.holesPlayed ? sub.putts : "–"}</td>
                </tr>
              </tbody>
            </table>
          );
        })}
      </div>

      <footer className="grid grid-cols-2 gap-2 border-t-2 border-ink px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        {finished ? (
          <>
            <Link href="/" className="flex min-h-16 items-center justify-center rounded-2xl border-2 border-ink text-lg font-black">
              {t("home")}
            </Link>
            <Link href="/play" className="flex min-h-16 items-center justify-center rounded-2xl bg-brand text-lg font-black text-white">
              {t("newRound")}
            </Link>
          </>
        ) : (
          <>
            <button onClick={onClose} className="min-h-16 rounded-2xl border-2 border-ink text-lg font-black">
              {t("keepPlaying")}
            </button>
            <button onClick={finish} className="min-h-16 rounded-2xl bg-ink text-lg font-black text-white">
              {t("finish")}
            </button>
          </>
        )}
      </footer>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-2xl border-2 border-ink p-2">
      <div className="text-xs font-bold uppercase text-muted">{label}</div>
      <div className={`text-4xl font-black tabular ${tone === "good" ? "text-brand" : tone === "bad" ? "text-danger" : ""}`}>{value}</div>
    </div>
  );
}
