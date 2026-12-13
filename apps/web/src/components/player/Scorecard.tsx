"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { coursePar, formatVsPar, getScore, holeOf, totals, type Round } from "@golps/core";
import { IconChevronLeft } from "@/components/ui/Icons";
import { TeeDot } from "@/lib/player/tees";
import { HoleReview } from "./HoleReview";
import { SyncStatus } from "./SyncStatus";

/** Tarjeta de la ronda: resumen y cada nueve en horizontal (los dos siempre a la vista). */
export function Scorecard({
  round,
  onClose,
  onGoToHole,
}: {
  round: Round;
  /** Sin onClose = ronda terminada (la tarjeta es la pantalla final). */
  onClose?: () => void;
  onGoToHole: (n: number) => void;
}) {
  const t = useTranslations("player");
  const finished = round.status === "finished";
  const numbers = Array.from({ length: round.course.holesCount }, (_, i) => i + 1);
  const nines = round.course.holesCount === 18 ? [numbers.slice(0, 9), numbers.slice(9)] : [numbers];
  const tot = totals(round);
  // Ronda terminada: hoyo abierto en el repaso (recorrido de los golpes).
  const [review, setReview] = useState<number | null>(null);

  const nineName = (i: number) => (nines.length > 1 ? (i === 0 ? t("out") : t("in")) : t("holesTitle"));
  const nineRange = (nine: number[]) => `${t("holesRange")} ${nine[0]}–${nine[nine.length - 1]}`;

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-augusta text-cream">
      {/* ── Encabezado ── */}
      <header className="flex items-center gap-3.5 px-4 pb-2 pt-[max(1.5rem,env(safe-area-inset-top))]">
        {onClose ? (
          <button
            onClick={onClose}
            aria-label={t("keepPlaying")}
            className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20 active:bg-black/30"
          >
            <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
          </button>
        ) : (
          <Link
            href="/"
            aria-label={t("myRounds")}
            className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20 active:bg-black/30"
          >
            <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
          </Link>
        )}
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="font-display text-[30px] font-bold leading-[1.05]">{finished ? t("finished") : t("scorecard")}</h1>
          <p className="flex min-w-0 items-center gap-1.5 text-[13px] text-cream/80">
            {round.tee ? <TeeDot tee={round.tee} size={10} /> : null}
            <span className="truncate">
              {round.course.name}
              {round.tee ? ` · ${t("teeLabel", { tee: t(`tees.${round.tee}`) })}` : ""}
            </span>
          </p>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-4 pb-3 pt-2">
        {/* ── Resumen ── */}
        <div className="grid grid-cols-3 gap-2">
          <Stat label={t("strokes")} value={tot.holesPlayed ? String(tot.strokes) : "—"} />
          <Stat label={t("vsPar")} value={tot.holesPlayed ? formatVsPar(tot.vsPar) : "—"} gold />
          <Stat label={t("putts")} value={tot.holesPlayed ? String(tot.putts) : "—"} />
        </div>

        <SyncStatus round={round} />

        {/* ── Nueves (ida y vuelta), siempre abiertos ── */}
        {nines.map((nine, i) => {
          const sub = totals(round, nine);
          const subText = sub.holesPlayed ? ` · ${sub.strokes}` : "";
          return (
            <section key={i} className="flex flex-col gap-2 rounded-[22px] bg-cream px-3 pb-2.5 pt-4 text-ink">
              <div className="flex items-baseline justify-between px-1">
                <h2 className="font-display text-xl font-bold">{nineName(i)}</h2>
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  {nineRange(nine)}
                  {subText}
                </span>
              </div>
              <table className="w-full table-fixed border-collapse text-center text-[15px] tabular">
                <thead>
                  <tr className="border-b border-augusta/25">
                    <th className="h-10 w-[58px] text-left text-[11px] font-bold tracking-[0.12em] text-muted">{t("hole").toUpperCase()}</th>
                    {nine.map((n) => (
                      <th key={n} className="h-10 p-0">
                        {finished ? (
                          <button
                            onClick={() => setReview(n)}
                            aria-label={`${t("reviewHole")} ${n}`}
                            className="h-10 w-full font-bold text-augusta underline decoration-augusta/40 decoration-2 underline-offset-4"
                          >
                            {n}
                          </button>
                        ) : (
                          <button
                            onClick={() => onGoToHole(n)}
                            aria-label={`${t("hole")} ${n}`}
                            className={`h-10 w-full font-bold ${n === round.currentHole ? "text-augusta underline decoration-2 underline-offset-4" : ""}`}
                          >
                            {n}
                          </button>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="text-muted">
                    <td className="h-10 text-left text-[11px] font-bold tracking-[0.12em]">{t("par").toUpperCase()}</td>
                    {nine.map((n) => (
                      <td key={n} className="h-10">
                        {holeOf(round, n)?.par ?? getScore(round, n).par}
                      </td>
                    ))}
                  </tr>
                  <tr className="text-[17px] font-extrabold">
                    <td className="h-10 text-left text-[11px] font-bold tracking-[0.12em] text-muted">{t("strokes").toUpperCase()}</td>
                    {nine.map((n) => {
                      const s = getScore(round, n);
                      const par = holeOf(round, n)?.par ?? s.par;
                      return (
                        <td key={n} className="h-10">
                          {s.strokes ? <ScoreMark strokes={s.strokes} par={par} /> : <span className="text-[#9AA79F]">–</span>}
                        </td>
                      );
                    })}
                  </tr>
                  <tr className="border-t border-augusta/15">
                    <td className="h-10 text-left text-[11px] font-bold tracking-[0.12em] text-muted">{t("putts").toUpperCase()}</td>
                    {nine.map((n) => {
                      const s = getScore(round, n);
                      return (
                        <td key={n} className="h-10">
                          {s.strokes ? s.putts : <span className="text-[#9AA79F]">–</span>}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 px-1 pb-0.5 pt-1 text-xs text-muted">
                {i === nines.length - 1 ? (
                  <>
                    <Legend shape="eagle" label={t("legendEagle")} />
                    <Legend shape="birdie" label={t("legendBirdie")} />
                    <Legend shape="bogey" label={t("legendBogey")} />
                    <Legend shape="double" label={t("legendDouble")} />
                  </>
                ) : null}
                <span className="ml-auto">
                  {t("par")} {coursePar(round, nine)}
                </span>
              </div>
            </section>
          );
        })}
        {finished ? <p className="text-center font-display text-sm italic text-cream/80">{t("reviewHint")}</p> : null}
      </div>

      {review != null ? <HoleReview round={round} holeNumber={review} onClose={() => setReview(null)} onNavigate={setReview} /> : null}
      <div className="pb-[env(safe-area-inset-bottom)]" aria-hidden />
    </div>
  );
}

function Stat({ label, value, gold = false }: { label: string; value: string; gold?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[16px] bg-black/20 p-3">
      <span className={`text-[11px] font-bold uppercase tracking-[0.18em] ${gold ? "text-gold" : "text-cream/80"}`}>{label}</span>
      <span className={`text-[34px] font-extrabold leading-none tracking-tight tabular ${gold ? "text-gold" : ""}`}>{value}</span>
    </div>
  );
}

/**
 * Marca del score, convención de tarjeta oficial: eagle o mejor (círculo doble), birdie (círculo),
 * par (sin marca), bogey (cuadrado), doble bogey o peor (cuadrado doble).
 */
function ScoreMark({ strokes, par }: { strokes: number; par: number }) {
  const d = strokes - par;
  if (d === 0) return <span className="inline-flex size-[25px] items-center justify-center">{strokes}</span>;
  const shape: Shape = d <= -2 ? "eagle" : d === -1 ? "birdie" : d === 1 ? "bogey" : "double";
  return <span className={`inline-flex items-center justify-center ${markShape(shape, "lg")}`}>{strokes}</span>;
}

type Shape = "eagle" | "birdie" | "bogey" | "double";

/** Contornos en verde: simple (25 px) o doble (21 px + contorno externo, ocupa ~26 px). */
function markShape(shape: Shape, size: "lg" | "sm") {
  const round = shape === "eagle" || shape === "birdie" ? "rounded-full" : "rounded-none";
  const double = shape === "eagle" || shape === "double";
  const box = size === "lg" ? (double ? "size-[21px]" : "size-[25px]") : double ? "size-2.5" : "size-3.5";
  const ring = double ? (size === "lg" ? "outline outline-[1.5px] outline-offset-1 outline-augusta" : "outline outline-1 outline-offset-1 outline-augusta") : "";
  return `${box} ${round} border-[1.5px] border-augusta ${ring}`;
}

function Legend({ shape, label }: { shape: Shape; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-flex size-4 items-center justify-center" aria-hidden>
        <span className={markShape(shape, "sm")} />
      </span>
      {label}
    </span>
  );
}
