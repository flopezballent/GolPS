"use client";

import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/Button";
import { usePlayerSession } from "@/lib/player/session";

/** Acceso a "Mis rondas" (con sesión) o invitación a ingresar (sin sesión). */
export function HomeAccount() {
  const t = useTranslations("home");
  const session = usePlayerSession();
  if (session === undefined) return <div className="h-14" aria-hidden />;
  return session ? (
    <ButtonLink href="/me" variant="outline" className="h-14 text-[17px]">
      {t("myRounds")}
    </ButtonLink>
  ) : (
    <ButtonLink href={`/login?next=${encodeURIComponent("/")}`} variant="outline" className="h-14 text-[17px]">
      {t("signInToSave")}
    </ButtonLink>
  );
}
