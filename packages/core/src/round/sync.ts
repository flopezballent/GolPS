import type { TeeColor } from "../types";
import type { CourseSnapshot, HoleScore, Round, RoundStatus, ShotMark } from "./round";
import { playOrder } from "./round";

/** Ronda tal como viaja a la API (independiente del almacenamiento local). */
export interface RoundUpload {
  id: string;
  course_id: string;
  course_name: string;
  tee: TeeColor | null;
  start_hole: number;
  current_hole: number;
  status: RoundStatus;
  started_at: string;
  finished_at: string | null;
  /** Versión de la ronda en el dispositivo: el servidor ignora versiones más viejas. */
  updated_at: string;
  holes: {
    hole_number: number;
    par: number;
    strokes: number;
    putts: number;
    /** Golpes marcados con GPS (solo si hay). */
    shots?: { lat: number; lng: number; accuracy_m: number | null; taken_at: string }[];
  }[];
}

const shotToUpload = (m: ShotMark) => ({ lat: m.lat, lng: m.lng, accuracy_m: m.accuracyM, taken_at: new Date(m.at).toISOString() });

export function roundToUpload(round: Round): RoundUpload {
  return {
    id: round.id,
    course_id: round.course.id,
    course_name: round.course.name,
    tee: round.tee ?? null,
    start_hole: round.startHole,
    current_hole: round.currentHole,
    status: round.status,
    started_at: new Date(round.startedAt).toISOString(),
    finished_at: round.finishedAt == null ? null : new Date(round.finishedAt).toISOString(),
    updated_at: new Date(round.updatedAt).toISOString(),
    holes: Object.values(round.scores)
      .filter((s) => s.strokes > 0)
      .sort((a, b) => a.holeNumber - b.holeNumber)
      .map((s) => ({
        hole_number: s.holeNumber,
        par: s.par,
        strokes: s.strokes,
        putts: s.putts,
        ...(s.shots?.length ? { shots: s.shots.map(shotToUpload) } : {}),
      })),
  };
}

/** Reconstruye una ronda guardada en el servidor (p. ej. para verla en otro teléfono). */
export function roundFromUpload(u: RoundUpload, course: CourseSnapshot): Round {
  const updatedAt = Date.parse(u.updated_at);
  const scores: Record<number, HoleScore> = {};
  for (const h of u.holes) {
    const shots = h.shots?.map((m) => ({ lat: m.lat, lng: m.lng, accuracyM: m.accuracy_m, at: Date.parse(m.taken_at) }));
    scores[h.hole_number] = {
      holeNumber: h.hole_number,
      par: h.par,
      strokes: h.strokes,
      putts: h.putts,
      ...(shots?.length ? { shots } : {}),
      updatedAt,
    };
  }
  const startHole = u.start_hole >= 1 && u.start_hole <= course.holesCount ? u.start_hole : 1;
  return {
    id: u.id,
    course,
    startHole,
    ...(u.tee ? { tee: u.tee } : {}),
    holeOrder: playOrder(course.holesCount, startHole),
    currentHole: u.current_hole || startHole,
    scores,
    status: u.status,
    startedAt: Date.parse(u.started_at),
    finishedAt: u.finished_at ? Date.parse(u.finished_at) : null,
    updatedAt,
  };
}

/** Resumen mínimo de una ronda para estadísticas (lo que devuelve la API de historial). */
export interface RoundSummary {
  holesPlayed: number;
  strokes: number;
  putts: number;
  parPlayed: number;
  status: RoundStatus;
}

export interface RoundStats {
  rounds: number;
  /** Rondas terminadas con 18 hoyos jugados. */
  full18: number;
  avgScore18: number | null;
  best18: number | null;
  /** Promedio de (golpes − par) por ronda, sobre rondas con 9+ hoyos jugados. */
  avgVsPar: number | null;
  avgPuttsPerHole: number | null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function roundStats(rounds: ReadonlyArray<RoundSummary>): RoundStats {
  const played = rounds.filter((r) => r.holesPlayed > 0);
  const full = played.filter((r) => r.holesPlayed === 18);
  const nine = played.filter((r) => r.holesPlayed >= 9);
  const holes = played.reduce((s, r) => s + r.holesPlayed, 0);
  const putts = played.reduce((s, r) => s + r.putts, 0);
  return {
    rounds: played.length,
    full18: full.length,
    avgScore18: full.length ? round1(full.reduce((s, r) => s + r.strokes, 0) / full.length) : null,
    best18: full.length ? Math.min(...full.map((r) => r.strokes)) : null,
    avgVsPar: nine.length ? round1(nine.reduce((s, r) => s + (r.strokes - r.parPlayed), 0) / nine.length) : null,
    avgPuttsPerHole: holes ? Math.round((putts / holes) * 100) / 100 : null,
  };
}
