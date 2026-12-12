"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { syncPending } from "@/lib/player/sync";

/** Sincroniza rondas pendientes al abrir la app, al volver la conexión y al ingresar. */
export function SyncManager() {
  useEffect(() => {
    void syncPending();
    const onOnline = () => void syncPending();
    window.addEventListener("online", onOnline);
    const { data } = createClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") void syncPending();
    });
    return () => {
      window.removeEventListener("online", onOnline);
      data.subscription.unsubscribe();
    };
  }, []);
  return null;
}
