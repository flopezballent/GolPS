import { getTranslations } from "next-intl/server";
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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-4xl font-black">{t("title")}</h1>
        <p className="mt-2 text-lg text-muted">{t("subtitle")}</p>
      </div>
      <LoginForm next={next} initialError={hasError ? t("callbackError") : null} />
    </main>
  );
}
