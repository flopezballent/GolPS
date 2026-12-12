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

export async function listRounds(): Promise<Round[]> {
  const all = await values<Round>(store);
  return all.sort((a, b) => b.startedAt - a.startedAt);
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
