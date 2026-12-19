import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { IconChevronLeft, IconChevronRight } from "@/components/ui/Icons";
import { diffColor, fmtAvg, fmtDiff, RESULT_KEYS, ResultsBar, ResultsLegend, StatTile } from "@/components/admin/stats";
import { canEditCourse, getCourseDetail } from "@/server/services/courses";
import { getCourseStats } from "@/server/services/stats";
import { ServiceError } from "@/server/errors";

export async function generateMetadata() {
  const t = await getTranslations("stats");
  return { title: t("title") };
}

export default async function CourseStatsPage({ params }: PageProps<"/admin/courses/[courseId]/estadisticas">) {
  const { courseId } = await params;
  const course = await getCourseDetail(courseId).catch((e) => {
    if (e instanceof ServiceError && e.code === "not_found") notFound();
    throw e;
  });
  if (!(await canEditCourse(courseId))) notFound();
  const [{ summary, holes }, t] = await Promise.all([getCourseStats(courseId), getTranslations()]);

  // Más difícil / más fácil: el que más (o menos) se pasa del par en promedio.
  const played = holes.filter((h) => h.plays > 0 && h.avgStrokes != null);
  const byDiff = [...played].sort((a, b) => b.avgStrokes! - b.par - (a.avgStrokes! - a.par));
  const hardest = byDiff.length >= 2 ? byDiff[0]! : null;
  const easiest = byDiff.length >= 2 ? byDiff[byDiff.length - 1]! : null;
  const lastPlayed = summary.lastPlayed
    ? new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(summary.lastPlayed))
    : null;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-7 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:p-6">
      <div className="flex items-start gap-3.5">
        <Link
          href="/admin"
          aria-label={t("common.back")}
          className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20 active:bg-black/30"
        >
          <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
        </Link>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{course.name}</p>
          <h1 className="font-display text-[32px] font-bold leading-tight">{t("stats.title")}</h1>
          <p className="mt-1 text-sm text-cream/75">{t("stats.anonymous")}</p>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={t("stats.rounds")} value={String(summary.rounds)} />
        <StatTile label={t("stats.finished")} value={String(summary.finishedRounds)} />
        <StatTile label={t("stats.holesPlayed")} value={String(summary.holesPlayed)} />
        <StatTile label={t("stats.shotsMarked")} value={String(summary.shotsMarked)} />
        {lastPlayed ? <p className="col-span-full text-sm font-bold text-cream/75">{t("stats.lastPlayed", { date: lastPlayed })}</p> : null}
      </section>

      {summary.rounds === 0 ? (
        <div className="rounded-[20px] border border-dashed border-cream/30 bg-black/15 p-5">
          <p className="font-display text-xl font-bold">{t("stats.emptyTitle")}</p>
          <p className="mt-1 text-cream/80">{t("stats.emptyBody")}</p>
        </div>
      ) : null}

      {hardest && easiest ? (
        <section className="grid grid-cols-2 gap-3">
          <Link href={`/admin/courses/${courseId}/estadisticas/${hardest.number}`} className="rounded-[18px] active:opacity-80">
            <StatTile
              label={t("stats.hardest")}
              value={t("hole.title", { number: hardest.number })}
              sub={`${fmtDiff(hardest.avgStrokes, hardest.par)} ${t("stats.vsPar")}`}
            />
          </Link>
          <Link href={`/admin/courses/${courseId}/estadisticas/${easiest.number}`} className="rounded-[18px] active:opacity-80">
            <StatTile
              label={t("stats.easiest")}
              value={t("hole.title", { number: easiest.number })}
              sub={`${fmtDiff(easiest.avgStrokes, easiest.par)} ${t("stats.vsPar")}`}
            />
          </Link>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-bold">{t("stats.byHole")}</h2>
        <ul className="flex flex-col gap-2">
          {holes.map((h) => (
            <li key={h.number}>
              <Link
                href={`/admin/courses/${courseId}/estadisticas/${h.number}`}
                className="flex items-center gap-3 rounded-[18px] bg-black/20 px-3.5 py-3 active:bg-black/30"
              >
                <span className="w-9 shrink-0 text-center font-display text-[28px] font-bold leading-none tabular">{h.number}</span>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="flex items-baseline justify-between gap-2 text-sm font-bold">
                    <span className="text-cream/80">
                      {t("hole.par")} {h.par} · {t("stats.plays", { count: h.plays })}
                    </span>
                    {h.avgPutts != null ? (
                      <span className="text-cream/70">
                        {fmtAvg(h.avgPutts)} {t("stats.putts").toLowerCase()}
                      </span>
                    ) : null}
                  </span>
                  <ResultsBar results={h.results} />
                </span>
                <span className="flex w-16 shrink-0 flex-col items-end">
                  {h.avgStrokes != null ? (
                    <>
                      <span className="text-[22px] font-extrabold leading-none tabular">{fmtAvg(h.avgStrokes)}</span>
                      <span className={`text-sm font-extrabold tabular ${diffColor(h.avgStrokes, h.par)}`}>{fmtDiff(h.avgStrokes, h.par)}</span>
                    </>
                  ) : (
                    <span className="text-[22px] font-extrabold leading-none text-cream/40">—</span>
                  )}
                </span>
                <IconChevronRight width={18} height={18} className="shrink-0 text-cream/50" />
              </Link>
            </li>
          ))}
        </ul>
        <ResultsLegend labels={Object.fromEntries(RESULT_KEYS.map((k) => [k, t(`stats.${k}`)]))} />
      </section>
    </main>
  );
}

