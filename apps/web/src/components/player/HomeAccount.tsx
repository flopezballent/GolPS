"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePlayerSession } from "@/lib/player/session";

/** Acceso a "Mis rondas" (con sesión) o invitación a ingresar (sin sesión). */
export function HomeAccount() {
  const t = useTranslations("home");
  const session = usePlayerSession();
  if (session === undefined) return <div className="h-14" aria-hidden />;
  return session ? (
    <Link href="/me" className="flex min-h-14 items-center justify-center rounded-xl border-2 border-ink text-lg font-bold">
      {t("myRounds")}
    </Link>
  ) : (
    <Link href={`/login?next=${encodeURIComponent("/me")}`} className="flex min-h-14 items-center justify-center rounded-xl border-2 border-ink text-lg font-bold">
      {t("signInToSave")}
    </Link>
  );
}
