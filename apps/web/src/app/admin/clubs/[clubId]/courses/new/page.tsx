import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createCourseAction } from "@/app/admin/actions";
import { IconChevronLeft } from "@/components/ui/Icons";
import { CourseForm } from "@/components/admin/CourseForm";
import { getClubCourseId, getClubName } from "@/server/services/courses";

export default async function NewCoursePage({ params }: PageProps<"/admin/clubs/[clubId]/courses/new">) {
  const { clubId } = await params;
  const [clubName, existing, t] = await Promise.all([getClubName(clubId), getClubCourseId(clubId), getTranslations()]);
  // Un club tiene una sola cancha: si ya la cargó, se va a editarla.
  if (existing) redirect(`/admin/courses/${existing}`);
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:p-6">
      <div className="flex items-start gap-3.5">
        <Link
          href="/admin"
          aria-label={t("common.back")}
          className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20 active:bg-black/30"
        >
          <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
        </Link>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{clubName}</p>
          <h1 className="font-display text-[32px] font-bold leading-tight">{t("admin.newCourse")}</h1>
        </div>
      </div>
      <CourseForm action={createCourseAction.bind(null, clubId)} submitLabel={t("admin.course.create")} />
    </main>
  );
}
