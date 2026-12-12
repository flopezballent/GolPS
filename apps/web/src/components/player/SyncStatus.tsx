"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { Round } from "@golps/core";
import { IconCloudCheck } from "@/components/ui/Icons";
import { usePlayerSession } from "@/lib/player/session";
import { onSyncChange, syncRound, syncStateOf, type SyncState } from "@/lib/player/sync";

/** Estado de guardado de una ronda en la cuenta (para la tarjeta). */
export function SyncStatus({ round }: { round: Round }) {
  const t = useTranslations("player");
  const session = usePlayerSession();
  const [state, setState] = useState<SyncState | null>(null);

  useEffect(() => {
    if (session === undefined) return;
    let alive = true;
    const refresh = () => syncStateOf(round).then((s) => alive && setState(s));
    void syncRound(round).then(refresh);
    const off = onSyncChange(refresh);
    return () => {
      alive = false;
      off();
    };
  }, [round, session]);

  if (session === undefined || state === null) return null;
  if (!session) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(`/round/${round.id}`)}`}
        className="block rounded-[16px] border border-gold/60 px-3 py-2.5 text-center text-sm font-semibold text-gold"
      >
        {t("saveSignIn")}
      </Link>
    );
  }
  return (
    <p className={`flex items-center justify-center gap-2 rounded-[16px] bg-black/20 px-3 py-2.5 text-sm font-semibold ${state === "synced" ? "text-cream" : "text-gold"}`}>
      {state === "synced" ? <IconCloudCheck width={18} height={18} strokeWidth={2} /> : null}
      {state === "synced" ? t("savedInAccount") : t("savePending")}
    </p>
  );
}
