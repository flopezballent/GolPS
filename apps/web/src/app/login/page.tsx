import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { GolpsLogo } from "@/components/ui/Icons";
import { LoginForm } from "./LoginForm";

export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: t("title") };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") ? sp.next : "/";
  // Mismo login para todos; si va al panel, se presenta como ingreso de clubes.
  const club = next.startsWith("/admin") || next.startsWith("/superadmin");
  const hasError = sp.error === "callback";
  const t = await getTranslations("auth");
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-7 px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))] [@media(max-height:640px)]:gap-4 [@media(max-height:640px)]:pb-[max(1rem,env(safe-area-inset-bottom))] [@media(max-height:640px)]:pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex flex-col items-center gap-3 text-center">
        {/* En pantallas bajas (iPhone SE) el logo se oculta para que el formulario entre sin scroll. */}
        <div className="flex size-[72px] items-center justify-center rounded-[22px] border-[1.5px] border-cream/35 [@media(max-height:640px)]:hidden">
          <GolpsLogo size={46} />
        </div>
        {club ? <p className="text-xs font-bold uppercase tracking-[0.28em] text-gold">{t("clubKicker")}</p> : null}
        <h1 className="font-display text-[40px] font-bold leading-none [@media(max-height:640px)]:text-[32px]">{club ? t("clubTitle") : t("title")}</h1>
        {club ? <p className="font-display text-lg italic text-cream/85 [@media(max-height:640px)]:text-base">{t("clubSubtitle")}</p> : null}
      </div>
      <LoginForm next={next} initialError={hasError ? t("callbackError") : null} />
      <Link
        href={club ? `/login?next=${encodeURIComponent("/")}` : `/login?next=${encodeURIComponent("/admin")}`}
        className="self-center p-3 text-[15px] font-medium text-cream underline underline-offset-4"
      >
        {club ? t("imPlayer") : t("imClub")}
      </Link>
    </main>
  );
}
