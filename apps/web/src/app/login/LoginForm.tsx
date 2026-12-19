"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { GoogleLogo } from "@/components/ui/Icons";
import { createClient } from "@/lib/supabase/client";
import { isNativeApp, nativeAuthRedirect } from "@/lib/native/platform";

export function LoginForm({ next, initialError }: { next: string; initialError: string | null }) {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "verifying">("idle");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(initialError);

  // En la app de iPhone el login vuelve por golps:// (si no, el link abriría Safari y la
  // sesión quedaría allá, no en la app).
  const redirectTo = () =>
    isNativeApp() ? nativeAuthRedirect(next) : `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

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
    // Google no deja iniciar sesión dentro de un WebView: en la app se abre el navegador del
    // sistema y la vuelta llega por golps://auth/callback (ver lib/native/auth).
    const native = isNativeApp();
    const { data, error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectTo(), skipBrowserRedirect: native },
    });
    if (error) return setError(error.message);
    if (native && data.url) {
      const { openAuthUrl } = await import("@/lib/native/auth");
      await openAuthUrl(data.url);
    }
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

  const field = "h-14 w-full rounded-[16px] border border-cream/25 bg-black/20 px-4 text-lg text-cream outline-none placeholder:text-cream/55 focus:border-gold";
  const labelCls = "text-xs font-bold uppercase tracking-[0.2em] text-cream/85";
  const note = (text: string, tone: "ok" | "error") => (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-[16px] px-4 py-3 text-sm font-medium ${tone === "error" ? "bg-[#F87171]/15 text-[#FECACA]" : "bg-black/20 text-cream"}`}>
      {text}
    </p>
  );

  if (status === "sent" || status === "verifying") {
    return (
      <div className="flex flex-col gap-4">
        {note(t("checkEmailCode", { email }), "ok")}
        {error ? note(error, "error") : null}
        <form onSubmit={verifyCode} className="flex flex-col gap-4">
          <label className="flex flex-col gap-2">
            <span className={labelCls}>{t("code")}</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={10}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className={`${field} text-center text-[28px] font-extrabold tracking-[0.4em] tabular`}
            />
          </label>
          <Button type="submit" variant="gold" className="h-[60px] text-lg" disabled={status === "verifying" || code.length < 6}>
            {status === "verifying" ? t("verifying") : t("verify")}
          </Button>
        </form>
        <button type="button" onClick={() => setStatus("idle")} className="min-h-12 text-sm text-cream/80 underline underline-offset-4">
          {t("changeEmail")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {error ? note(error, "error") : null}
      <form onSubmit={sendLink} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className={labelCls}>{t("email")}</span>
          <input
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            placeholder={t("emailPlaceholder")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={field}
          />
        </label>
        <Button type="submit" variant="gold" className="h-[60px] text-lg" disabled={status === "sending"}>
          {status === "sending" ? t("sending") : t("sendLink")}
        </Button>
      </form>
      <div className="flex items-center gap-3 text-sm text-cream/70">
        <hr className="flex-1 border-cream/25" />
        {t("or")}
        <hr className="flex-1 border-cream/25" />
      </div>
      <Button type="button" variant="outline" className="h-14 text-[17px]" onClick={google}>
        {/* Logo sobre círculo blanco: la "G" de Google se ve bien sobre cualquier fondo */}
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white">
          <GoogleLogo size={18} />
        </span>
        {t("google")}
      </Button>
    </div>
  );
}
