"use client";

// Rondas guardadas en el dispositivo (IndexedDB). Cada ronda incluye el snapshot de la
// cancha, así se puede jugar sin señal. La sincronización con la cuenta llega en la fase 3.
import { createStore, del, get, set, values } from "idb-keyval";
import type { Round } from "@golps/core";

const store = typeof indexedDB !== "undefined" ? createStore("golps", "rounds") : undefined;
const CURRENT_KEY = "golps.currentRoundId";

export async function saveRound(round: Round): Promise<void> {
  await set(round.id, round, store);
}

export async function loadRound(id: string): Promise<Round | undefined> {
  return get<Round>(id, store);
}

export async function deleteRound(id: string): Promise<void> {
  await del(id, store);
}

/** La ronda es de esta cuenta (o no tiene dueño: jugada sin cuenta antes de exigir ingresar). */
export function isRoundOf(round: Round, userId: string): boolean {
  return !round.userId || round.userId === userId;
}

/** Rondas de la cuenta guardadas en este dispositivo (otras cuentas del mismo teléfono quedan afuera). */
export async function listRounds(userId: string): Promise<Round[]> {
  const all = (await values<Round>(store)).filter((r) => isRoundOf(r, userId));
  return all.sort((a, b) => b.startedAt - a.startedAt);
}

/** Borra del dispositivo las rondas de una cuenta (p. ej. al eliminarla). */
export async function deleteRoundsOf(userId: string): Promise<void> {
  for (const r of await values<Round>(store)) if (r.userId === userId) await del(r.id, store);
  const current = getCurrentRoundId();
  if (current && !(await get<Round>(current, store))) setCurrentRoundId(null);
}

/** Rondas de una cancha guardadas en este dispositivo: la en curso primero, después las más recientes. */
export async function listRoundsForCourse(courseId: string, userId: string): Promise<Round[]> {
  const all = (await listRounds(userId)).filter((r) => r.course.id === courseId);
  return all.sort((a, b) => Number(b.status === "in_progress") - Number(a.status === "in_progress") || b.startedAt - a.startedAt);
}

/**
 * Pide al navegador que no borre los datos del sitio (p. ej. Safari los borra tras 7 días sin
 * uso si la web no está instalada). Es un pedido: el navegador puede negarlo.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export function getCurrentRoundId(): string | null {
  try {
    return localStorage.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
}

export function setCurrentRoundId(id: string | null) {
  try {
    if (id) localStorage.setItem(CURRENT_KEY, id);
    else localStorage.removeItem(CURRENT_KEY);
  } catch {
    // modo privado / almacenamiento bloqueado: la ronda igual queda en IndexedDB
  }
}
