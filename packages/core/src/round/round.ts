import type { CourseFeature, Hole, TeeColor } from "../types";

/** Snapshot de la cancha guardado dentro de la ronda: permite jugar sin conexión. */
export interface CourseSnapshot {
  id: string;
  name: string;
  clubName: string | null;
  holesCount: 9 | 18;
  holes: Hole[];
  /** Elementos de la cancha (fuera de límite, bunkers, agua…). Opcional: rondas anteriores no lo tienen. */
  features?: CourseFeature[];
}

/** Posición desde la que se pegó un golpe (GPS del teléfono al tocar "Marcar golpe"). */
export interface ShotMark {
  lat: number;
  lng: number;
  /** Precisión del GPS en metros al marcar (null si no se conoce). */
  accuracyM: number | null;
  at: number;
}

export interface HoleScore {
  holeNumber: number;
  /** Par al momento de jugar (si el club lo cambia después, el historial no se altera). */
  par: number;
  strokes: number;
  putts: number;
  /** Golpes marcados con ubicación, en orden (opcional: rondas anteriores no lo tienen). */
  shots?: ShotMark[];
  updatedAt: number;
}

export type RoundStatus = "in_progress" | "finished";


export interface Round {
  /** UUID generado en el cliente: idempotente al sincronizar. */
  id: string;
  /**
   * Cuenta que juega la ronda (rondas sin dueño: jugadas sin cuenta en versiones anteriores;
   * las adopta la primera cuenta que ingresa en el teléfono).
   */
  userId?: string;
  course: CourseSnapshot;
  startHole: number;
  /** Tee desde el que juega (opcional: rondas anteriores no lo tienen). */
  tee?: TeeColor;
  /** Orden de juego, p. ej. [10..18, 1..9] si se sale del 10. */
  holeOrder: number[];
  currentHole: number;
  scores: Record<number, HoleScore>;
  status: RoundStatus;
  startedAt: number;
  finishedAt: number | null;
  updatedAt: number;
}

export const MAX_STROKES = 30;

/** Orden de juego según la cantidad de hoyos y el hoyo de salida. */
export function playOrder(holesCount: number, startHole: number): number[] {
  if (!Number.isInteger(holesCount) || holesCount < 1) throw new Error(`holesCount inválido: ${holesCount}`);
  if (!Number.isInteger(startHole) || startHole < 1 || startHole > holesCount) {
    throw new Error(`Hoyo de salida inválido: ${startHole}`);
  }
  return Array.from({ length: holesCount }, (_, i) => ((startHole - 1 + i) % holesCount) + 1);
}

/** Hoyos de salida permitidos: cualquiera de la cancha (después del último sigue el 1). */
export function allowedStartHoles(holesCount: number): number[] {
  return Array.from({ length: holesCount }, (_, i) => i + 1);
}

export function createRound(args: { id: string; course: CourseSnapshot; startHole?: number; tee?: TeeColor; now: number }): Round {
  const startHole = args.startHole ?? 1;
  if (!allowedStartHoles(args.course.holesCount).includes(startHole)) {
    throw new Error(`No se puede salir del hoyo ${startHole} en una cancha de ${args.course.holesCount}`);
  }
  return {
    id: args.id,
    course: args.course,
    startHole,
    ...(args.tee ? { tee: args.tee } : {}),
    holeOrder: playOrder(args.course.holesCount, startHole),
    currentHole: startHole,
    scores: {},
    status: "in_progress",
    startedAt: args.now,
    finishedAt: null,
    updatedAt: args.now,
  };
}

export function holeOf(round: Round, holeNumber: number): Hole | undefined {
  return round.course.holes.find((h) => h.number === holeNumber);
}

function scoreOf(round: Round, holeNumber: number): HoleScore {
  return (
    round.scores[holeNumber] ?? {
      holeNumber,
      par: holeOf(round, holeNumber)?.par ?? 4,
      strokes: 0,
      putts: 0,
      updatedAt: 0,
    }
  );
}

function withScore(round: Round, s: HoleScore, now: number): Round {
  return { ...round, scores: { ...round.scores, [s.holeNumber]: { ...s, updatedAt: now } }, updatedAt: now };
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * Las marcas son golpes que no son putts: nunca puede haber más marcas que golpes − putts.
 * Si se restan golpes por debajo de eso, se descartan las últimas marcas.
 */
function fitShots(s: HoleScore): HoleScore {
  if (!s.shots?.length) return s;
  const max = Math.max(0, s.strokes - s.putts);
  return s.shots.length > max ? { ...s, shots: s.shots.slice(0, max) } : s;
}

/** Suma/resta golpes. Los putts nunca superan a los golpes. */
export function addStrokes(round: Round, holeNumber: number, delta: number, now: number): Round {
  const s = scoreOf(round, holeNumber);
  const strokes = clamp(s.strokes + delta, 0, MAX_STROKES);
  return withScore(round, fitShots({ ...s, strokes, putts: Math.min(s.putts, strokes) }), now);
}

/**
 * Suma/resta putts. Un putt ES un golpe: los golpes (score del hoyo) se mueven junto con
 * los putts. Así, contando en vivo, golpes = tiros + putts sin cargar dos veces.
 */
export function addPutts(round: Round, holeNumber: number, delta: number, now: number): Round {
  const s = scoreOf(round, holeNumber);
  const putts = clamp(s.putts + delta, 0, MAX_STROKES);
  const applied = putts - s.putts;
  const strokes = clamp(s.strokes + applied, putts, MAX_STROKES);
  return withScore(round, fitShots({ ...s, putts: Math.min(putts, strokes), strokes }), now);
}

/** "Marcar golpe": suma un golpe y guarda desde dónde se pegó. */
export function markShot(round: Round, holeNumber: number, at: Omit<ShotMark, "at">, now: number): Round {
  const s = scoreOf(round, holeNumber);
  if (s.strokes >= MAX_STROKES) return round;
  const mark: ShotMark = { lat: at.lat, lng: at.lng, accuracyM: at.accuracyM, at: now };
  return withScore(round, { ...s, strokes: s.strokes + 1, shots: [...(s.shots ?? []), mark] }, now);
}

/** Deshace la última marca del hoyo (y el golpe que sumó). */
export function undoLastShot(round: Round, holeNumber: number, now: number): Round {
  const s = scoreOf(round, holeNumber);
  if (!s.shots?.length) return round;
  const strokes = Math.max(0, s.strokes - 1);
  return withScore(round, { ...s, strokes, putts: Math.min(s.putts, strokes), shots: s.shots.slice(0, -1) }, now);
}

export function shotsOf(round: Round, holeNumber: number): ShotMark[] {
  return round.scores[holeNumber]?.shots ?? [];
}

export function getScore(round: Round, holeNumber: number): HoleScore {
  return scoreOf(round, holeNumber);
}

export function isHoleScored(round: Round, holeNumber: number): boolean {
  return (round.scores[holeNumber]?.strokes ?? 0) > 0;
}

/** Hoyo siguiente/anterior en el orden de juego (null en los extremos). */
export function adjacentHole(round: Round, holeNumber: number, dir: 1 | -1): number | null {
  const i = round.holeOrder.indexOf(holeNumber);
  if (i < 0) return null;
  return round.holeOrder[i + dir] ?? null;
}

export function goToHole(round: Round, holeNumber: number, now: number): Round {
  if (!round.holeOrder.includes(holeNumber)) return round;
  return { ...round, currentHole: holeNumber, updatedAt: now };
}

export function finishRound(round: Round, now: number): Round {
  return { ...round, status: "finished", finishedAt: now, updatedAt: now };
}

export interface Totals {
  strokes: number;
  putts: number;
  /** Par de los hoyos jugados (con golpes anotados). */
  parPlayed: number;
  /** Golpes − par de los hoyos jugados. */
  vsPar: number;
  holesPlayed: number;
}

export function totals(round: Round, holeNumbers: number[] = round.holeOrder): Totals {
  let strokes = 0, putts = 0, parPlayed = 0, holesPlayed = 0;
  for (const n of holeNumbers) {
    const s = round.scores[n];
    if (!s || s.strokes <= 0) continue;
    strokes += s.strokes;
    putts += s.putts;
    parPlayed += s.par;
    holesPlayed += 1;
  }
  return { strokes, putts, parPlayed, vsPar: strokes - parPlayed, holesPlayed };
}

/** Par total de la cancha (o de los hoyos indicados). */
export function coursePar(round: Round, holeNumbers: number[] = round.holeOrder): number {
  return holeNumbers.reduce((acc, n) => acc + (holeOf(round, n)?.par ?? 0), 0);
}

/** "E" (even), "+3", "−2" (signo menos tipográfico). */
export function formatVsPar(vsPar: number): string {
  if (vsPar === 0) return "E";
  return vsPar > 0 ? `+${vsPar}` : `−${Math.abs(vsPar)}`;
}
