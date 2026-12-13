"use client";

// Sincronización de rondas con la cuenta del jugador.
// La ronda se juega siempre en el dispositivo (IndexedDB); si hay sesión, se sube entera a la
// API. El servidor ignora versiones viejas (updated_at), así que reintentar es seguro.
import { createStore, get, set } from "idb-keyval";
import { roundToUpload, type Round } from "@golps/core";
import { getPlayerSession } from "./session";
import { flushDeletes } from "./deletions";
import { listRounds, saveRound } from "./store";

const syncStore = typeof indexedDB !== "undefined" ? createStore("golps-sync", "synced") : undefined;
const EVENT = "golps:sync";

export type SyncState = "synced" | "pending" | "local";

/** Versión (updatedAt) de la última subida exitosa de cada ronda. */
async function syncedVersion(roundId: string): Promise<number | undefined> {
  return get<number>(roundId, syncStore);
}

export async function syncStateOf(round: Round): Promise<SyncState> {
  if (!(await getPlayerSession())) return "local";
  const v = await syncedVersion(round.id);
  return v != null && v >= round.updatedAt ? "synced" : "pending";
}

/** Ids de rondas cuya última versión ya está en la cuenta. */
export async function syncedIds(rounds: Round[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (const r of rounds) {
    const v = await syncedVersion(r.id);
    if (v != null && v >= r.updatedAt) out.add(r.id);
  }
  return out;
}

/** Marca una versión como ya guardada en el servidor (p. ej. al bajarla de la cuenta). */
export async function markSynced(roundId: string, version: number) {
  await set(roundId, version, syncStore);
}

/** Sube una ronda. Devuelve false si no hay sesión o falló (queda pendiente). */
export async function syncRound(round: Round): Promise<boolean> {
  if (!(await getPlayerSession())) return false;
  const v = await syncedVersion(round.id);
  if (v != null && v >= round.updatedAt) return true;
  try {
    const res = await fetch(`/api/v1/rounds/${round.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(roundToUpload(round)),
    });
    if (!res.ok) return false;
    await set(round.id, round.updatedAt, syncStore);
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    return false; // sin señal: se reintenta al volver la conexión
  }
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** Sube la ronda poco después del último cambio (agrupa toques seguidos de + / −). */
export function scheduleSync(round: Round, delayMs = 1500) {
  clearTimeout(timers.get(round.id));
  timers.set(
    round.id,
    setTimeout(() => {
      timers.delete(round.id);
      void syncRound(round);
    }, delayMs),
  );
}

/**
 * Rondas con golpes marcados que se sincronizaron antes de que la API guardara golpes: ya
 * figuran como subidas, así que se les sube la versión una vez para que vuelvan a viajar.
 */
const SHOTS_RESYNC_KEY = "golps:shots-resync-v1";

async function resyncRoundsWithShots(rounds: Round[]): Promise<Round[]> {
  try {
    if (localStorage.getItem(SHOTS_RESYNC_KEY)) return rounds;
  } catch {
    return rounds;
  }
  const out: Round[] = [];
  for (const r of rounds) {
    const hasShots = Object.values(r.scores).some((s) => s.shots?.length);
    const v = await syncedVersion(r.id);
    if (hasShots && v != null && v >= r.updatedAt) {
      const bumped = { ...r, updatedAt: r.updatedAt + 1 };
      await saveRound(bumped);
      out.push(bumped);
    } else out.push(r);
  }
  try {
    localStorage.setItem(SHOTS_RESYNC_KEY, "1");
  } catch {
    // sin almacenamiento: se reintenta la próxima vez
  }
  return out;
}

let running: Promise<number> | null = null;

/** Sube todas las rondas pendientes de este dispositivo (incluye las jugadas sin cuenta). */
export function syncPending(): Promise<number> {
  running ??= (async () => {
    try {
      const session = await getPlayerSession();
      if (!session) return 0;
      await flushDeletes();
      let n = 0;
      for (let r of await resyncRoundsWithShots(await listRounds(session.userId))) {
        if (!r.userId) {
          // Jugada sin cuenta en este teléfono: pasa a ser de quien ingresó.
          r = { ...r, userId: session.userId };
          await saveRound(r);
        }
        if (await syncRound(r)) n++;
      }
      return n;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Suscribirse a cambios de estado de sincronización (para refrescar indicadores). */
export function onSyncChange(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}
