import { getScore, markShot, type Round } from "@golps/core";
import { loadRound, saveRound } from "./store";
import { scheduleSync } from "./sync";

/** Evento de ventana: una ronda cambió fuera de la pantalla de juego (p. ej. desde una notificación). */
export const ROUND_UPDATED_EVENT = "golps:round-updated";

/** Lo que viaja dentro del aviso «¿Registrar golpe?». */
export interface ShotPromptData {
  roundId: string;
  hole: number;
  lat: number;
  lng: number;
  accuracyM: number;
  /** Cuándo se detuvo el jugador (epoch ms). */
  at: number;
}

/**
 * «Registrar golpe» desde el aviso: anota el golpe en la ronda guardada en el teléfono (sin abrir
 * la pantalla), lo sincroniza y avisa a la pantalla de juego si está abierta. No lo anota si la
 * ronda ya terminó o si el jugador ya marcó un golpe en ese hoyo después de detenerse.
 */
export async function recordPromptedShot(data: ShotPromptData): Promise<Round | null> {
  const round = await loadRound(data.roundId);
  if (!round || round.status !== "in_progress") return null;
  const last = getScore(round, data.hole).shots?.at(-1);
  if (last && last.at >= data.at) return null;
  const next = markShot(round, data.hole, { lat: data.lat, lng: data.lng, accuracyM: Math.round(data.accuracyM) }, Date.now());
  if (next === round) return null;
  await saveRound(next);
  scheduleSync(next);
  window.dispatchEvent(new CustomEvent<Round>(ROUND_UPDATED_EVENT, { detail: next }));
  return next;
}
