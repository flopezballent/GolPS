import "server-only";
import type { LatLng } from "@golps/core";
import { createClient } from "@/lib/supabase/server";
import { fromPg } from "@/server/errors";

// Estadísticas de la cancha para el club. Solo agregados y golpes anónimos: las funciones de
// Postgres controlan que quien pide sea administrador de la cancha (o superadmin).

export interface CourseStatsSummary {
  rounds: number;
  finishedRounds: number;
  holesPlayed: number;
  shotsMarked: number;
  lastPlayed: string | null;
}

export interface HoleStats {
  number: number;
  par: number;
  plays: number;
  avgStrokes: number | null;
  avgPutts: number | null;
  /** Resultados respecto del par: -2 o mejor, -1, 0, +1, +2 o peor. */
  results: { eagles: number; birdies: number; pars: number; bogeys: number; doubles: number };
}

export interface HoleShot {
  /** Agrupa los golpes de una misma ronda (no identifica al jugador). */
  roundRef: string;
  seq: number;
  from: LatLng;
  /** Dónde terminó (la marca siguiente); null si después vinieron los putts. */
  to: LatLng | null;
  distanceM: number | null;
}

const num = (v: unknown): number | null => (v == null ? null : Number(v));

/** Solo el resumen (p. ej. para la tarjeta de la pantalla principal del club). */
export async function getStatsSummary(courseId: string): Promise<CourseStatsSummary> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("course_stats_summary", { p_course_id: courseId }).single();
  if (error) throw fromPg(error, "No se pudieron cargar las estadísticas");
  return toSummary(data as Record<string, unknown>);
}

function toSummary(s: Record<string, unknown>): CourseStatsSummary {
  return {
    rounds: Number(s.rounds ?? 0),
    finishedRounds: Number(s.finished_rounds ?? 0),
    holesPlayed: Number(s.holes_played ?? 0),
    shotsMarked: Number(s.shots_marked ?? 0),
    lastPlayed: (s.last_played as string | null) ?? null,
  };
}

export async function getCourseStats(courseId: string): Promise<{ summary: CourseStatsSummary; holes: HoleStats[] }> {
  const supabase = await createClient();
  const [sumRes, holesRes] = await Promise.all([
    supabase.rpc("course_stats_summary", { p_course_id: courseId }).single(),
    supabase.rpc("course_hole_stats", { p_course_id: courseId }),
  ]);
  if (sumRes.error) throw fromPg(sumRes.error, "No se pudieron cargar las estadísticas");
  if (holesRes.error) throw fromPg(holesRes.error, "No se pudieron cargar las estadísticas");
  return {
    summary: toSummary(sumRes.data as Record<string, unknown>),
    holes: ((holesRes.data ?? []) as Record<string, unknown>[]).map((h) => ({
      number: Number(h.hole_number),
      par: Number(h.par),
      plays: Number(h.plays ?? 0),
      avgStrokes: num(h.avg_strokes),
      avgPutts: num(h.avg_putts),
      results: {
        eagles: Number(h.eagles ?? 0),
        birdies: Number(h.birdies ?? 0),
        pars: Number(h.pars ?? 0),
        bogeys: Number(h.bogeys ?? 0),
        doubles: Number(h.doubles ?? 0),
      },
    })),
  };
}

/** Golpes marcados en un hoyo (todas las rondas, anónimos). */
export async function getHoleShots(courseId: string, hole: number): Promise<HoleShot[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("course_shots", { p_course_id: courseId, p_hole: hole });
  if (error) throw fromPg(error, "No se pudieron cargar los golpes");
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    roundRef: String(r.round_ref),
    seq: Number(r.seq),
    from: { lat: Number(r.from_lat), lng: Number(r.from_lng) },
    to: r.to_lat == null || r.to_lng == null ? null : { lat: Number(r.to_lat), lng: Number(r.to_lng) },
    distanceM: num(r.distance_m),
  }));
}
