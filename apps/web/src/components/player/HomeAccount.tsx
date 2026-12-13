"use client";

import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/Button";

/** Acceso a "Mis rondas" (la pantalla de inicio solo lo muestra con sesión). */
export function HomeAccount() {
  const t = useTranslations("home");
  return (
    <ButtonLink href="/me" variant="outline" className="h-14 text-[17px]">
      {t("myRounds")}
    </ButtonLink>
  );
}
