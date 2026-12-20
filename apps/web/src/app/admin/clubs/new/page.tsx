import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { IconChevronLeft } from "@/components/ui/Icons";
import { ClubForm } from "@/components/admin/ClubForm";
import { requireUser } from "@/server/auth";

export async function generateMetadata() {
  const t = await getTranslations("admin.clubForm");
  return { title: t("title") };
}

export default async function NewClubPage() {
  await requireUser("/admin/clubs/new");
  const t = await getTranslations();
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
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{t("admin.title")}</p>
          <h1 className="font-display text-[32px] font-bold leading-tight">{t("admin.clubForm.title")}</h1>
        </div>
      </div>
      <p className="text-[15px] leading-snug text-cream/85">{t("admin.clubForm.intro")}</p>
      <ClubForm />
    </main>
  );
}
