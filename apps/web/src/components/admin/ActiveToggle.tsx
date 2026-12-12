"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { setCourseActiveAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/Button";

export function ActiveToggle({ courseId, active }: { courseId: string; active: boolean }) {
  const t = useTranslations("admin");
  const [pending, start] = useTransition();
  return (
    <Button
      size="md"
      variant={active ? "secondary" : "primary"}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await setCourseActiveAction(courseId, !active);
          if (!r.ok) alert(r.error);
        })
      }
    >
      {active ? t("deactivate") : t("activate")}
    </Button>
  );
}
