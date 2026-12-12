import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { isSuperadmin, requireUser } from "@/server/auth";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser("/admin");
  const [superadmin, t] = await Promise.all([isSuperadmin(), getTranslations()]);
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b-2 border-ink bg-white px-4 py-2">
        <Link href="/admin" className="flex items-center gap-2 text-xl font-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" width={32} height={32} />
          {t("common.appName")}
        </Link>
        {superadmin ? (
          <span className="rounded-md bg-ink px-2 py-0.5 text-xs font-bold uppercase text-white">{t("admin.superadminBadge")}</span>
        ) : null}
        <span className="ml-auto hidden truncate text-sm text-muted sm:block">{user.email}</span>
        <form action="/auth/signout" method="post">
          <button className="min-h-12 rounded-lg px-3 font-bold underline">{t("auth.signOut")}</button>
        </form>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
