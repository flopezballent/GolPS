"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Alert, Field, Input } from "@/components/ui/Field";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ next, initialError }: { next: string; initialError: string | null }) {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(initialError);

  const redirectTo = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo() },
    });
    if (error) {
      setError(error.message);
      setStatus("idle");
    } else {
      setStatus("sent");
    }
  }

  async function google() {
    setError(null);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectTo() },
    });
    if (error) setError(error.message);
  }

  if (status === "sent") return <Alert tone="success">{t("checkEmail", { email })}</Alert>;

  return (
    <div className="flex flex-col gap-5">
      {error ? <Alert>{error}</Alert> : null}
      <form onSubmit={sendLink} className="flex flex-col gap-4">
        <Field label={t("email")}>
          <Input
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            placeholder={t("emailPlaceholder")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Button type="submit" size="xl" disabled={status === "sending"}>
          {status === "sending" ? t("sending") : t("sendLink")}
        </Button>
      </form>
      <div className="flex items-center gap-3 text-muted">
        <hr className="flex-1 border-line" />
        {t("or")}
        <hr className="flex-1 border-line" />
      </div>
      <Button type="button" variant="secondary" size="xl" onClick={google}>
        {t("google")}
      </Button>
    </div>
  );
}
