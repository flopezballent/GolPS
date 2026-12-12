import { getTranslations } from "next-intl/server";
import { GolpsLogo } from "@/components/ui/Icons";
import { LoginForm } from "./LoginForm";

export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: t("title") };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") ? sp.next : "/admin";
  const hasError = sp.error === "callback";
  const t = await getTranslations("auth");
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-7 px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-[72px] items-center justify-center rounded-[22px] border-[1.5px] border-cream/35">
          <GolpsLogo size={46} />
        </div>
        <h1 className="font-display text-[40px] font-bold leading-none">{t("title")}</h1>
        <p className="font-display text-lg italic text-cream/85">{t("subtitle")}</p>
      </div>
      <LoginForm next={next} initialError={hasError ? t("callbackError") : null} />
    </main>
  );
}
