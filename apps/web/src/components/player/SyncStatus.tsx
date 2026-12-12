"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { Round } from "@golps/core";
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
        className="block rounded-xl bg-neutral-900 px-3 py-2 text-center text-sm font-bold text-amber-300 underline"
      >
        {t("saveSignIn")}
      </Link>
    );
  }
  return (
    <p className={`rounded-xl px-3 py-2 text-center text-sm font-bold ${state === "synced" ? "bg-neutral-900 text-green-400" : "bg-neutral-900 text-amber-300"}`}>
      {state === "synced" ? `✓ ${t("savedInAccount")}` : t("savePending")}
    </p>
  );
}
