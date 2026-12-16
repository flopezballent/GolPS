import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { HoleEditor } from "@/components/admin/HoleEditor";
import { canEditCourse, getCourseDetail } from "@/server/services/courses";
import { ServiceError } from "@/server/errors";

export async function generateMetadata({ params }: PageProps<"/admin/courses/[courseId]/holes/[number]">) {
  const { number } = await params;
  const t = await getTranslations("hole");
  return { title: t("title", { number }) };
}

export default async function HolePage({ params }: PageProps<"/admin/courses/[courseId]/holes/[number]">) {
  const { courseId, number } = await params;
  const n = Number(number);
  const course = await getCourseDetail(courseId).catch((e) => {
    if (e instanceof ServiceError && e.code === "not_found") notFound();
    throw e;
  });
  const hole = course.holes.find((h) => h.number === n);
  if (!hole || !(await canEditCourse(courseId))) notFound();

  const prevHole = course.holes.find((h) => h.number === n - 1) ?? null;
  const otherHandicaps = course.holes
    .filter((h) => h.number !== n && h.handicap != null)
    .map((h) => ({ number: h.number, handicap: h.handicap! }));

  return (
    <HoleEditor
      key={hole.id}
      courseId={course.id}
      courseName={course.name}
      holesCount={course.holesCount}
      courseLocation={course.location}
      hole={hole}
      prevHoleGreen={prevHole?.green ?? null}
      otherHandicaps={otherHandicaps}
      features={course.features}
    />
  );
}
