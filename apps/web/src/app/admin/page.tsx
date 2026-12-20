import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Alert } from "@/components/ui/Field";
import { IconChart, IconChevronRight, IconFlag } from "@/components/ui/Icons";
import { ActiveToggle } from "@/components/admin/ActiveToggle";
import { ButtonLink } from "@/components/ui/Button";
import { isSuperadmin, requireUser } from "@/server/auth";
import { listAdminClubs } from "@/server/services/courses";
import { getStatsSummary } from "@/server/services/stats";

export async function generateMetadata() {
  const t = await getTranslations("admin");
  return { title: t("title") };
}

export default async function AdminHome() {
  const user = await requireUser("/admin");
  const [clubs, superadmin, t] = await Promise.all([listAdminClubs(), isSuperadmin(), getTranslations("admin")]);
  // Cada club tiene una sola cancha. Las rondas jugadas son solo un dato de la tarjeta: si no
  // se pueden leer, la pantalla igual funciona.
  const rounds = await Promise.all(
    clubs.map((c) => (c.courses[0] ? getStatsSummary(c.courses[0].id).then((s) => s.rounds).catch(() => null) : null)),
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:p-6">
      {clubs.length === 0 ? (
        <>
          <h1 className="font-display text-[32px] font-bold leading-tight">{t("title")}</h1>
          <Alert tone="info">
            <p className="font-bold">{t("noClubsTitle")}</p>
            <p>{t("noClubsBody", { email: user.email ?? "" })}</p>
          </Alert>
          <ButtonLink href="/admin/clubs/new" size="xl" className="font-display">
            + {t("newClub")}
          </ButtonLink>
        </>
      ) : null}

      {clubs.map((club, i) => {
        const course = club.courses[0] ?? null;
        const complete = course ? course.completeHoles === course.holesCount : false;
        return (
          <section key={club.id} className="flex flex-col gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{t("title")}</p>
              <h1 className="font-display text-[30px] font-bold leading-tight">{club.name}</h1>
              {club.city ? <p className="text-cream/75">{club.city}</p> : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <SectionCard
                href={course ? `/admin/courses/${course.id}` : `/admin/clubs/${club.id}/courses/new`}
                icon={<IconFlag width={26} height={26} />}
                title={t("sections.course")}
                body={course ? t("sections.courseBody") : t("sections.courseEmpty")}
                foot={
                  course ? (
                    <>
                      <span className="text-cream/80">
                        {course.name} · {t("holesCount", { count: course.holesCount })}
                      </span>
                      <span className={`font-bold ${complete ? "text-cream" : "text-gold"}`}>
                        {complete ? `✓ ${t("allComplete")}` : `⚠ ${t("completeness", { complete: course.completeHoles, total: course.holesCount })}`}
                      </span>
                    </>
                  ) : (
                    <span className="font-bold text-gold">+ {t("newCourse")}</span>
                  )
                }
              />
              <SectionCard
                href={course ? `/admin/courses/${course.id}/estadisticas` : null}
                icon={<IconChart width={26} height={26} />}
                title={t("sections.stats")}
                body={t("sections.statsBody")}
                foot={
                  <span className={course ? "font-bold text-cream/80" : "text-cream/70"}>
                    {course ? (rounds[i] != null ? t("sections.statsRounds", { count: rounds[i] }) : null) : t("sections.statsLocked")}
                  </span>
                }
              />
            </div>

            {course ? (
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`rounded-full px-3 py-1 text-sm font-bold ${course.isActive ? "bg-cream text-ink" : "border border-cream/40 text-cream/75"}`}
                >
                  {course.isActive ? t("active") : t("inactive")}
                </span>
                {superadmin ? <ActiveToggle courseId={course.id} active={course.isActive} /> : null}
              </div>
            ) : null}
          </section>
        );
      })}

      {superadmin && clubs.length > 0 ? (
        <ButtonLink href="/admin/clubs/new" variant="secondary" size="md" className="self-start">
          + {t("newClubSuperadmin")}
        </ButtonLink>
      ) : null}
    </main>
  );
}

/** Sección grande de la pantalla principal (toda la tarjeta es el link). */
function SectionCard({ href, icon, title, body, foot }: { href: string | null; icon: ReactNode; title: string; body: string; foot: ReactNode }) {
  const inner = (
    <>
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-gold text-ink">{icon}</span>
        <span className="flex-1 font-display text-[26px] font-bold leading-none">{title}</span>
        {href ? <IconChevronRight width={22} height={22} className="text-cream/70" /> : null}
      </div>
      <p className="text-[15px] leading-snug text-cream/85">{body}</p>
      <div className="mt-auto flex flex-col gap-0.5 border-t border-cream/15 pt-3 text-sm">{foot}</div>
    </>
  );
  const cls = "flex min-h-48 flex-col gap-3 rounded-[22px] border border-cream/20 bg-black/20 p-5";
  return href ? (
    <Link href={href} className={`${cls} shadow-lg transition-colors hover:bg-black/30 active:bg-black/35`}>
      {inner}
    </Link>
  ) : (
    <div className={`${cls} opacity-60`} aria-disabled>
      {inner}
    </div>
  );
}
