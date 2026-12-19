import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { metersTo } from "@golps/core";
import { IconChevronLeft, IconChevronRight } from "@/components/ui/Icons";
import { HoleHeatMap, type HeatShot } from "@/components/admin/HoleHeatMap";
import { fmtAvg, fmtDiff, RESULT_COLORS, RESULT_KEYS, ResultsBar, StatTile } from "@/components/admin/stats";
import { canEditCourse, getCourseDetail } from "@/server/services/courses";
import { getCourseStats, getHoleShots } from "@/server/services/stats";
import { ServiceError } from "@/server/errors";

export async function generateMetadata() {
  const t = await getTranslations("stats");
  return { title: t("title") };
}

export default async function HoleStatsPage({ params }: PageProps<"/admin/courses/[courseId]/estadisticas/[number]">) {
  const { courseId, number: raw } = await params;
  const number = Number(raw);
  const course = await getCourseDetail(courseId).catch((e) => {
    if (e instanceof ServiceError && e.code === "not_found") notFound();
    throw e;
  });
  const hole = course.holes.find((h) => h.number === number);
  if (!hole || !(await canEditCourse(courseId))) notFound();
  const [{ holes }, shots, t] = await Promise.all([getCourseStats(courseId), getHoleShots(courseId, number), getTranslations()]);
  const stats = holes.find((h) => h.number === number);

  // Salida promedio: distancia del golpe 1 hasta la marca siguiente (en par 3 suele caer en el green, sin marca).
  const teeShots = shots.filter((s) => s.seq === 1 && s.distanceM != null).map((s) => s.distanceM!);
  const teeAvg = teeShots.length ? Math.round(metersTo(teeShots.reduce((a, b) => a + b, 0) / teeShots.length, "yd")) : null;
  const total = stats ? RESULT_KEYS.reduce((a, k) => a + stats.results[k], 0) : 0;
  const heat: HeatShot[] = shots.map((s) => ({ seq: s.seq, from: s.from, to: s.to }));
  const prev = number > 1 ? number - 1 : null;
  const next = number < course.holesCount ? number + 1 : null;
  const base = `/admin/courses/${courseId}/estadisticas`;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:p-6">
      <div className="flex items-start gap-3.5">
        <Link
          href={base}
          aria-label={t("common.back")}
          className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20 active:bg-black/30"
        >
          <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{t("stats.title")}</p>
          <h1 className="font-display text-[32px] font-bold leading-tight">{t("hole.title", { number })}</h1>
          <p className="text-sm font-bold uppercase tracking-[0.06em] text-cream/80">
            {t("hole.par")} {hole.par}
            {hole.handicap ? ` · Hcp ${hole.handicap}` : ""}
          </p>
        </div>
        <nav className="flex shrink-0 gap-2">
          {prev ? (
            <Link href={`${base}/${prev}`} aria-label={t("hole.prev")} className="flex size-11 items-center justify-center rounded-[14px] bg-black/20 active:bg-black/30">
              <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
            </Link>
          ) : null}
          {next ? (
            <Link href={`${base}/${next}`} aria-label={t("hole.next")} className="flex size-11 items-center justify-center rounded-[14px] bg-black/20 active:bg-black/30">
              <IconChevronRight width={20} height={20} strokeWidth={2.4} />
            </Link>
          ) : null}
        </nav>
      </div>

      {stats && stats.plays > 0 ? (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={t("stats.avg")} value={fmtAvg(stats.avgStrokes)} sub={`${fmtDiff(stats.avgStrokes, hole.par)} ${t("stats.vsPar")}`} />
            <StatTile label={t("stats.putts")} value={fmtAvg(stats.avgPutts)} />
            <StatTile label={t("stats.timesPlayed")} value={String(stats.plays)} />
            <StatTile label={t("stats.teeShot")} value={teeAvg != null ? `${teeAvg} yd` : "—"} />
          </section>

          <section className="flex flex-col gap-3 rounded-[20px] bg-black/20 p-4">
            <h2 className="font-display text-xl font-bold">{t("stats.results")}</h2>
            <ResultsBar results={stats.results} className="h-3" />
            <ul className="grid grid-cols-1 gap-1.5 text-[15px] sm:grid-cols-2">
              {RESULT_KEYS.map((k) => (
                <li key={k} className="flex items-center gap-2">
                  <span className="size-3 shrink-0 rounded-full" style={{ background: RESULT_COLORS[k] }} />
                  <span className="flex-1">{t(`stats.${k}`)}</span>
                  <span className="font-bold tabular">{stats.results[k]}</span>
                  <span className="w-12 text-right text-sm font-bold text-cream/70 tabular">
                    {total ? `${Math.round((stats.results[k] / total) * 100)}%` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : (
        <p className="rounded-[20px] border border-dashed border-cream/30 bg-black/15 p-4 text-cream/85">{t("stats.noPlays")}</p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-bold">{t("stats.heatTitle")}</h2>
        {shots.length ? (
          <HoleHeatMap tees={hole.tees ?? (hole.tee ? { white: hole.tee } : {})} green={hole.green} features={course.features} shots={heat} />
        ) : (
          <p className="rounded-[20px] border border-dashed border-cream/30 bg-black/15 p-4 text-cream/85">{t("stats.heatEmpty")}</p>
        )}
      </section>
    </main>
  );
}
