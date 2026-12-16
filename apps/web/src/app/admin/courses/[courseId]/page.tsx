import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { missingParts, TEE_COLORS, type TeeColor } from "@golps/core";
import { ButtonLink } from "@/components/ui/Button";
import { IconChevronLeft } from "@/components/ui/Icons";
import { updateCourseAction } from "@/app/admin/actions";
import { CourseForm } from "@/components/admin/CourseForm";
import { DeleteCourseButton } from "@/components/admin/DeleteCourseButton";
import { canEditCourse, getCourseDetail } from "@/server/services/courses";
import { ServiceError } from "@/server/errors";

const TEE_DOT: Record<TeeColor, string> = { black: "#111111", blue: "#1d4ed8", white: "#ffffff", red: "#dc2626" };

export default async function CoursePage({ params }: PageProps<"/admin/courses/[courseId]">) {
  const { courseId } = await params;
  const course = await getCourseDetail(courseId).catch((e) => {
    if (e instanceof ServiceError && e.code === "not_found") notFound();
    throw e;
  });
  if (!(await canEditCourse(courseId))) notFound();
  const t = await getTranslations();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:p-6">
      <div className="flex items-start gap-3.5">
        <Link
          href="/admin"
          aria-label={t("common.back")}
          className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20 active:bg-black/30"
        >
          <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
        </Link>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{course.clubName}</p>
          <h1 className="font-display text-[32px] font-bold leading-tight">{course.name}</h1>
          <p className={`mt-1 text-sm font-bold ${course.completeHoles === course.holesCount ? "text-cream" : "text-gold"}`}>
            {t("admin.completeness", { complete: course.completeHoles, total: course.holesCount })}
          </p>
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">{t("admin.course.holesTitle")}</h2>
          <ButtonLink href={`/admin/courses/${course.id}/mapa`} variant="secondary" size="md">
            {t("courseMap.open")}
          </ButtonLink>
        </div>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {course.holes.map((h) => {
            const missing = missingParts(h);
            return (
              <li key={h.id}>
                <Link
                  href={`/admin/courses/${course.id}/holes/${h.number}`}
                  className={`flex min-h-24 flex-col items-center justify-center rounded-[18px] p-2 text-center ${h.isComplete ? "bg-cream text-ink" : "border-[1.5px] border-dashed border-gold/80 bg-black/20 text-cream"}`}
                  aria-label={`${t("hole.title", { number: h.number })} · ${h.isComplete ? t("admin.course.complete") : t("admin.course.incomplete")}`}
                >
                  <span className="font-display text-3xl font-bold tabular">{h.number}</span>
                  <span className="text-sm font-bold">
                    {t("hole.par")} {h.par}
                    {h.handicap ? ` · H${h.handicap}` : ""}
                  </span>
                  <span className={`text-xs font-bold ${h.isComplete ? "text-augusta" : "text-gold"}`}>
                    {h.isComplete ? "✓" : missing.map((k) => t(`parts.${k}`)).join(" · ")}
                  </span>
                  {/* Salidas cargadas, por color */}
                  <span className="mt-1 flex gap-1" aria-hidden>
                    {TEE_COLORS.map((c) => (
                      <span
                        key={c}
                        className={`size-2.5 rounded-full border ${h.tees?.[c] ? "border-ink/40" : "border-dashed border-current opacity-40"}`}
                        style={h.tees?.[c] ? { background: TEE_DOT[c] } : undefined}
                      />
                    ))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-bold">{t("admin.course.details")}</h2>
        <CourseForm
          action={updateCourseAction.bind(null, course.id)}
          submitLabel={t("common.save")}
          initial={{ name: course.name, holesCount: course.holesCount, city: course.city, address: course.address, location: course.location }}
        />
      </section>

      <section className="flex flex-col gap-3 rounded-[20px] border border-cream/20 bg-black/20 p-4">
        <h2 className="font-display text-xl font-bold">{t("admin.course.dangerZone")}</h2>
        <DeleteCourseButton courseId={course.id} name={course.name} />
      </section>
    </main>
  );
}
