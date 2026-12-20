"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { createClubAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/Button";
import { Alert, Field, Input } from "@/components/ui/Field";

export function ClubForm() {
  const t = useTranslations("admin.clubForm");
  const [state, formAction, pending] = useActionState(createClubAction, null);
  return (
    <form action={formAction} className="flex flex-col gap-5">
      {state && !state.ok ? <Alert>{state.error}</Alert> : null}
      <Field label={t("name")}>
        <Input name="name" required minLength={2} maxLength={120} autoComplete="organization" />
      </Field>
      <Field label={t("city")}>
        <Input name="city" maxLength={120} autoComplete="address-level2" />
      </Field>
      <Button type="submit" size="xl" className="font-display" disabled={pending}>
        {pending ? t("creating") : t("submit")}
      </Button>
    </form>
  );
}
