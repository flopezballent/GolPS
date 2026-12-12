import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createCourseAction } from "@/app/admin/actions";
import { CourseForm } from "@/components/admin/CourseForm";
import { getClubName } from "@/server/services/courses";

export default async function NewCoursePage({ params }: PageProps<"/admin/clubs/[clubId]/courses/new">) {
  const { clubId } = await params;
  const [clubName, t] = await Promise.all([getClubName(clubId), getTranslations()]);
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-6">
      <Link href="/admin" className="font-bold underline">
        ← {t("common.back")}
      </Link>
      <div>
        <p className="text-muted">{clubName}</p>
        <h1 className="text-3xl font-black">{t("admin.newCourse")}</h1>
      </div>
      <CourseForm action={createCourseAction.bind(null, clubId)} submitLabel={t("admin.course.create")} />
    </main>
  );
}
