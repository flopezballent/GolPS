import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/Button";

export default async function Home() {
  const t = await getTranslations();
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 p-6">
      <div className="flex flex-col items-center gap-4 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={96} height={96} />
        <h1 className="text-5xl font-black tracking-tight">{t("common.appName")}</h1>
        <p className="text-xl text-muted">{t("common.tagline")}</p>
      </div>
      <div className="flex flex-col gap-3">
        <span className="flex min-h-16 items-center justify-center rounded-xl border-2 border-dashed border-line px-4 text-center text-muted">
          {t("home.playSoon")}
        </span>
        <ButtonLink href="/admin" variant="secondary" size="xl">
          {t("home.clubAccess")}
        </ButtonLink>
      </div>
    </main>
  );
}
