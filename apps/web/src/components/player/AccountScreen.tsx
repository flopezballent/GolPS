"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { IconChevronLeft, IconClose, IconUser } from "@/components/ui/Icons";
import { createClient } from "@/lib/supabase/client";
import { getPlayerSession } from "@/lib/player/session";
import { deleteRoundsOf } from "@/lib/player/store";
import { useUnit } from "@/lib/player/useUnit";
import { UnitToggle } from "./UnitToggle";

/** "Tu cuenta": datos, preferencias, cerrar sesión y eliminar la cuenta. */
export function AccountScreen({ email }: { email: string | null }) {
  const t = useTranslations("account");
  const [unit, setUnit] = useUnit();
  const [confirming, setConfirming] = useState(false);

  const label = "text-xs font-bold uppercase tracking-[0.2em] text-cream/80";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.75rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-3.5">
        <Link href="/" aria-label={t("title")} className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20">
          <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
        </Link>
        <h1 className="font-display text-[32px] font-bold leading-tight">{t("title")}</h1>
      </header>

      <section className="flex items-center gap-3.5 rounded-[20px] bg-cream p-4 text-ink">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-augusta text-cream" aria-hidden>
          <IconUser width={24} height={24} strokeWidth={2} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">{t("email")}</span>
          <span className="truncate text-[17px] font-semibold">{email}</span>
        </span>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={label}>{t("preferences")}</h2>
        <div className="flex items-center justify-between gap-3 rounded-[16px] bg-black/20 px-4 py-3">
          <span className="text-base font-semibold">{t("units")}</span>
          <UnitToggle unit={unit} onChange={setUnit} tone="dark" />
        </div>
      </section>

      <form action="/auth/signout" method="post">
        <button className="h-14 w-full rounded-[16px] border-[1.5px] border-cream/60 text-[17px] font-semibold active:bg-black/10">
          {t("signOut")}
        </button>
      </form>

      <section className="mt-auto flex flex-col gap-2.5 rounded-[20px] border border-cream/15 bg-black/20 p-4">
        <h2 className="font-display text-xl font-bold">{t("dangerZone")}</h2>
        <p className="text-sm text-cream/80">{t("deleteHint")}</p>
        <button
          onClick={() => setConfirming(true)}
          className="h-12 rounded-[14px] bg-burgundy text-base font-bold text-cream active:brightness-90"
        >
          {t("delete")}
        </button>
      </section>

      {confirming ? <DeleteSheet onCancel={() => setConfirming(false)} /> : null}
    </main>
  );
}

/** Confirmación para eliminar la cuenta (acción irreversible). */
function DeleteSheet({ onCancel }: { onCancel: () => void }) {
  const t = useTranslations("account");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel, busy]);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const session = await getPlayerSession();
      const res = await fetch("/api/v1/me", { method: "DELETE" });
      if (!res.ok) throw new Error(String(res.status));
      // La cuenta ya no existe: se limpian sus rondas de este teléfono y la sesión local.
      if (session) await deleteRoundsOf(session.userId).catch(() => undefined);
      await createClient()
        .auth.signOut({ scope: "local" })
        .catch(() => undefined);
      window.location.replace("/");
    } catch {
      setError(t("deleteError"));
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-labelledby="delete-title">
      <button className="absolute inset-0 bg-black/60" aria-label={t("cancel")} onClick={() => !busy && onCancel()} />
      <div className="relative mx-auto flex w-full max-w-md flex-col gap-4 rounded-t-[28px] bg-augusta-deep px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 text-cream shadow-2xl">
        <span className="mx-auto h-1.5 w-10 rounded-full bg-cream/30" aria-hidden />
        <div className="flex items-center justify-between gap-3">
          <h2 id="delete-title" className="font-display text-[26px] font-bold leading-tight">
            {t("deleteTitle")}
          </h2>
          <button onClick={onCancel} disabled={busy} aria-label={t("cancel")} className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20">
            <IconClose width={20} height={20} strokeWidth={2.4} />
          </button>
        </div>
        <p className="text-[15px] text-cream/85">{t("deleteHint")}</p>
        {error ? (
          <p role="alert" className="rounded-[14px] bg-burgundy px-3 py-2 text-sm font-semibold">
            {error}
          </p>
        ) : null}
        <button
          onClick={remove}
          disabled={busy}
          className="h-14 rounded-[16px] bg-burgundy text-[17px] font-bold text-cream active:brightness-90 disabled:opacity-60"
        >
          {busy ? t("deleting") : t("deleteConfirm")}
        </button>
        <button onClick={onCancel} disabled={busy} className="h-12 text-base font-semibold text-cream/85">
          {t("cancel")}
        </button>
      </div>
    </div>
  );
}
