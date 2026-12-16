import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CourseMapEditor } from "@/components/admin/CourseMapEditor";
import { canEditCourse, getCourseDetail } from "@/server/services/courses";
import { ServiceError } from "@/server/errors";

export async function generateMetadata() {
  const t = await getTranslations("courseMap");
  return { title: t("title") };
}

export default async function CourseMapPage({ params }: PageProps<"/admin/courses/[courseId]/mapa">) {
  const { courseId } = await params;
  const course = await getCourseDetail(courseId).catch((e) => {
    if (e instanceof ServiceError && e.code === "not_found") notFound();
    throw e;
  });
  if (!(await canEditCourse(courseId))) notFound();
  return (
    <CourseMapEditor
      courseId={course.id}
      courseName={course.name}
      courseLocation={course.location}
      holes={course.holes}
      initial={course.features}
    />
  );
}
