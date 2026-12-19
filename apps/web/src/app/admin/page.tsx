import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Field";
import { ActiveToggle } from "@/components/admin/ActiveToggle";
import { isSuperadmin, requireUser } from "@/server/auth";
import { listAdminClubs } from "@/server/services/courses";

export async function generateMetadata() {
  const t = await getTranslations("admin");
  return { title: t("title") };
}

export default async function AdminHome() {
  const user = await requireUser("/admin");
  const [clubs, superadmin, t] = await Promise.all([listAdminClubs(), isSuperadmin(), getTranslations("admin")]);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:p-6">
      <h1 className="font-display text-[32px] font-bold leading-tight">{t("title")}</h1>

      {clubs.length === 0 ? (
        <Alert tone="info">
          <p className="font-bold">{t("noClubsTitle")}</p>
          <p>{t("noClubsBody", { email: user.email ?? "" })}</p>
        </Alert>
      ) : null}

      {clubs.map((club) => (
        <section key={club.id} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{t("club")}</p>
              <h2 className="font-display text-[26px] font-bold leading-tight">{club.name}</h2>
              {club.city ? <p className="text-cream/75">{club.city}</p> : null}
            </div>
            {/* Un club tiene una sola cancha: el botón solo aparece mientras no la cargó. */}
            {club.courses.length === 0 ? (
              <ButtonLink href={`/admin/clubs/${club.id}/courses/new`} size="md">
                + {t("newCourse")}
              </ButtonLink>
            ) : null}
          </div>

          {club.courses.length === 0 ? <p className="font-display text-lg italic text-cream/75">{t("noCourses")}</p> : null}

          <ul className="flex flex-col gap-3">
            {club.courses.map((course) => {
              const complete = course.completeHoles === course.holesCount;
              return (
                <li key={course.id} className="flex flex-col gap-3 rounded-[20px] border border-cream/25 bg-black/20 p-4 sm:flex-row sm:items-center">
                  <Link href={`/admin/courses/${course.id}`} className="flex flex-1 flex-col gap-1">
                    <span className="font-display text-[22px] font-bold leading-tight underline-offset-4 hover:underline">{course.name}</span>
                    <span className="text-cream/75">
                      {t("holesCount", { count: course.holesCount })}
                      {course.city ? ` · ${course.city}` : ""}
                    </span>
                    <span className={`text-sm font-bold ${complete ? "text-cream" : "text-gold"}`}>
                      {complete ? `✓ ${t("allComplete")}` : `⚠ ${t("completeness", { complete: course.completeHoles, total: course.holesCount })}`}
                    </span>
                  </Link>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1 text-sm font-bold ${course.isActive ? "bg-cream text-ink" : "border border-cream/40 text-cream/75"}`}
                    >
                      {course.isActive ? t("active") : t("inactive")}
                    </span>
                    {superadmin ? <ActiveToggle courseId={course.id} active={course.isActive} /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}
