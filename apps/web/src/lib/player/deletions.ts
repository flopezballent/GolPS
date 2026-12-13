"use client";

// Borrado de rondas: se borra del teléfono enseguida y de la cuenta cuando hay señal.
// Mientras el borrado en la cuenta esté pendiente, la ronda no se muestra en el historial
// (si no, volvería a aparecer al juntar la lista de la cuenta).
import { deleteRound, getCurrentRoundId, setCurrentRoundId } from "./store";

const KEY = "golps:pending-round-deletes";

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function write(ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(KEY, JSON.stringify(ids));
    else localStorage.removeItem(KEY);
  } catch {
    // sin almacenamiento: el borrado en la cuenta se intenta solo esta vez
  }
}

/** Rondas borradas en este teléfono que todavía no se borraron de la cuenta. */
export function pendingDeletes(): Set<string> {
  return new Set(read());
}

/** Intenta borrar de la cuenta las rondas pendientes (sin señal, quedan para después). */
export async function flushDeletes(): Promise<void> {
  for (const id of read()) {
    try {
      const res = await fetch(`/api/v1/me/rounds/${id}`, { method: "DELETE" });
      // 204: borrada · 404: ya no estaba · 401: sin sesión (se reintenta al ingresar)
      if (res.ok || res.status === 404) write(read().filter((x) => x !== id));
    } catch {
      return; // sin señal
    }
  }
}

/** Borra una ronda del teléfono y (ahora o cuando haya señal) de la cuenta. */
export async function deleteRoundEverywhere(id: string): Promise<void> {
  await deleteRound(id);
  if (getCurrentRoundId() === id) setCurrentRoundId(null);
  write([...new Set([...read(), id])]);
  await flushDeletes();
}
