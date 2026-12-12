"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Alert, Field, Input } from "@/components/ui/Field";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ next, initialError }: { next: string; initialError: string | null }) {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "verifying">("idle");
  const [code, setCode] = useState("");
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

  // Código de 6 dígitos: funciona aunque el link del email se abra en otro navegador
  // (p. ej. con GolPS instalada en la pantalla de inicio del iPhone).
  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setStatus("verifying");
    setError(null);
    const { error } = await createClient().auth.verifyOtp({ email, token: code.trim(), type: "email" });
    if (error) {
      setError(t("codeInvalid"));
      setStatus("sent");
    } else {
      window.location.assign(next);
    }
  }

  if (status === "sent" || status === "verifying") {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="success">{t("checkEmailCode", { email })}</Alert>
        {error ? <Alert>{error}</Alert> : null}
        <form onSubmit={verifyCode} className="flex flex-col gap-4">
          <Field label={t("code")}>
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={10}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="text-center text-2xl tracking-[0.4em] tabular"
            />
          </Field>
          <Button type="submit" size="xl" disabled={status === "verifying" || code.length < 6}>
            {status === "verifying" ? t("verifying") : t("verify")}
          </Button>
        </form>
        <button type="button" onClick={() => setStatus("idle")} className="min-h-12 text-sm font-bold underline">
          {t("changeEmail")}
        </button>
      </div>
    );
  }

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
