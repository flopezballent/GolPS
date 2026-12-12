import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { missingPoints } from "@golps/core";
import { updateCourseAction } from "@/app/admin/actions";
import { CourseForm } from "@/components/admin/CourseForm";
import { DeleteCourseButton } from "@/components/admin/DeleteCourseButton";
import { canEditCourse, getCourseDetail } from "@/server/services/courses";
import { ServiceError } from "@/server/errors";

export default async function CoursePage({ params }: PageProps<"/admin/courses/[courseId]">) {
  const { courseId } = await params;
  const course = await getCourseDetail(courseId).catch((e) => {
    if (e instanceof ServiceError && e.code === "not_found") notFound();
    throw e;
  });
  if (!(await canEditCourse(courseId))) notFound();
  const t = await getTranslations();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 p-4 sm:p-6">
      <Link href="/admin" className="font-bold underline">
        ← {t("common.back")}
      </Link>
      <div>
        <p className="text-muted">{course.clubName}</p>
        <h1 className="text-3xl font-black">{course.name}</h1>
        <p className={`mt-1 font-bold ${course.completeHoles === course.holesCount ? "text-brand" : "text-warn"}`}>
          {t("admin.completeness", { complete: course.completeHoles, total: course.holesCount })}
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-black">{t("admin.course.holesTitle")}</h2>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {course.holes.map((h) => {
            const missing = missingPoints(h);
            return (
              <li key={h.id}>
                <Link
                  href={`/admin/courses/${course.id}/holes/${h.number}`}
                  className={`flex min-h-24 flex-col items-center justify-center rounded-xl border-2 p-2 text-center ${h.isComplete ? "border-ink bg-white" : "border-warn bg-amber-50"}`}
                  aria-label={`${t("hole.title", { number: h.number })} · ${h.isComplete ? t("admin.course.complete") : t("admin.course.incomplete")}`}
                >
                  <span className="text-3xl font-black tabular">{h.number}</span>
                  <span className="text-sm font-bold">
                    {t("hole.par")} {h.par}
                    {h.handicap ? ` · H${h.handicap}` : ""}
                  </span>
                  <span className={`text-xs font-bold ${h.isComplete ? "text-brand" : "text-warn"}`}>
                    {h.isComplete ? "✓" : missing.map((k) => t(`points.${k}`).charAt(0)).join(" ")}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-black">{t("admin.course.details")}</h2>
        <CourseForm
          action={updateCourseAction.bind(null, course.id)}
          submitLabel={t("common.save")}
          initial={{ name: course.name, holesCount: course.holesCount, city: course.city, address: course.address, location: course.location }}
        />
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border-2 border-danger p-4">
        <h2 className="text-xl font-black text-danger">{t("admin.course.dangerZone")}</h2>
        <DeleteCourseButton courseId={course.id} name={course.name} />
      </section>
    </main>
  );
}
