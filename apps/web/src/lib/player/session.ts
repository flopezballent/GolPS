"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export interface PlayerSession {
  userId: string;
  email: string | null;
}

let cached: PlayerSession | null | undefined;

/** Sesión actual (local, sin red): sirve para decidir si sincronizar. */
export async function getPlayerSession(): Promise<PlayerSession | null> {
  const { data } = await createClient().auth.getSession();
  const u = data.session?.user;
  cached = u ? { userId: u.id, email: u.email ?? null } : null;
  return cached;
}

/** Hook: sesión del jugador (undefined mientras carga). Se actualiza al ingresar/salir. */
export function usePlayerSession(): PlayerSession | null | undefined {
  const [session, setSession] = useState<PlayerSession | null | undefined>(cached);
  useEffect(() => {
    let alive = true;
    getPlayerSession().then((s) => alive && setSession(s));
    const { data } = createClient().auth.onAuthStateChange((_e, s) => {
      const u = s?.user;
      cached = u ? { userId: u.id, email: u.email ?? null } : null;
      if (alive) setSession(cached);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return session;
}
