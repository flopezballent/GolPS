"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { deleteCourseAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Field";

export function DeleteCourseButton({ courseId, name }: { courseId: string; name: string }) {
  const t = useTranslations();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      {error ? <Alert>{error}</Alert> : null}
      <Button
        variant="danger"
        size="md"
        disabled={pending}
        onClick={() => {
          if (!confirm(t("admin.course.deleteConfirm", { name }))) return;
          start(async () => {
            const r = await deleteCourseAction(courseId);
            if (r && !r.ok) setError(r.error);
          });
        }}
      >
        {t("common.delete")}
      </Button>
    </div>
  );
}
