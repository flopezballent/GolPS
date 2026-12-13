import Link from "next/link";
import { GolpsLogo } from "@/components/ui/Icons";
import { getTranslations } from "next-intl/server";
import { isSuperadmin, requireUser } from "@/server/auth";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser("/admin");
  const [superadmin, t] = await Promise.all([isSuperadmin(), getTranslations()]);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-cream/10 bg-augusta-deep px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <Link href="/admin" className="flex items-center gap-2.5 font-display text-2xl font-bold">
          <GolpsLogo size={30} />
          {t("common.appName")}
        </Link>
        {superadmin ? (
          <span className="rounded-full bg-gold px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink">
            {t("admin.superadminBadge")}
          </span>
        ) : null}
        <span className="ml-auto hidden truncate text-sm text-cream/70 sm:block">{user.email}</span>
        <form action="/auth/signout" method="post" className="ml-auto sm:ml-0">
          <button className="min-h-12 rounded-[14px] px-3 text-sm font-medium text-cream/85 underline underline-offset-4">{t("auth.signOut")}</button>
        </form>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
