import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { HomeAccount } from "@/components/player/HomeAccount";
import { ResumeRound } from "@/components/player/ResumeRound";
import { ButtonLink } from "@/components/ui/Button";
import { GolpsLogo, IconFlag } from "@/components/ui/Icons";
import { getUser } from "@/server/auth";

export default async function Home() {
  const [t, user] = await Promise.all([getTranslations(), getUser()]);
  return (
    <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col overflow-hidden px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(3.5rem,env(safe-area-inset-top))]">
      {/* Anillos decorativos */}
      <svg aria-hidden="true" width="520" height="520" viewBox="0 0 520 520" className="pointer-events-none absolute -right-[230px] -top-[120px] opacity-[0.08]">
        <circle cx="260" cy="260" r="250" fill="none" stroke="#F6F1E1" strokeWidth="2" />
        <circle cx="260" cy="260" r="190" fill="none" stroke="#F6F1E1" strokeWidth="2" />
        <circle cx="260" cy="260" r="130" fill="none" stroke="#F6F1E1" strokeWidth="2" />
      </svg>

      <div className="relative flex flex-1 flex-col items-center justify-center gap-[22px] text-center">
        <div className="flex size-24 items-center justify-center rounded-[26px] border-[1.5px] border-cream/35">
          <GolpsLogo size={60} />
        </div>
        <div className="flex flex-col items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-gold">{t("home.kicker")}</p>
          <h1 className="font-display text-[64px] font-bold leading-none tracking-[-0.01em]">{t("common.appName")}</h1>
          <span className="mb-1 mt-2.5 h-px w-10 bg-cream/45" aria-hidden />
          <p className="font-display text-xl font-semibold italic leading-snug text-cream/90">{t("home.claim")}</p>
          <p className="text-sm text-cream/75">{t("home.free")}</p>
        </div>
      </div>

      <div className="relative flex flex-col gap-3">
        {/* Jugar requiere cuenta: sin sesión, el único camino es ingresar. */}
        {user ? (
          <>
            <ResumeRound />
            <ButtonLink href="/play" variant="gold" className="h-[60px] text-lg">
              <IconFlag width={20} height={20} strokeWidth={2.2} />
              {t("home.play")}
            </ButtonLink>
            <HomeAccount />
          </>
        ) : (
          <ButtonLink href={`/login?next=${encodeURIComponent("/")}`} variant="gold" className="h-[60px] text-lg">
            {t("home.signIn")}
          </ButtonLink>
        )}
        <Link href="/admin" className="mt-2.5 self-center p-3 text-[15px] font-medium text-cream underline underline-offset-4">
          {t("home.clubAccess")}
        </Link>
      </div>
    </main>
  );
}
