import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { HomeAccount } from "@/components/player/HomeAccount";
import { ResumeRound } from "@/components/player/ResumeRound";
import { ButtonLink } from "@/components/ui/Button";

export default async function Home() {
  const t = await getTranslations();
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={88} height={88} />
        <h1 className="text-5xl font-black tracking-tight">{t("common.appName")}</h1>
        <p className="text-xl text-muted">{t("common.tagline")}</p>
      </div>
      <div className="flex flex-col gap-3">
        <ResumeRound />
        <ButtonLink href="/play" size="xl" className="min-h-20 text-2xl">
          ⛳ {t("home.play")}
        </ButtonLink>
        <HomeAccount />
        <Link href="/admin" className="py-3 text-center font-bold text-muted underline">
          {t("home.clubAccess")}
        </Link>
      </div>
    </main>
  );
}
