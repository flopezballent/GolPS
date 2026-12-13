import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RoundSummaryDto, RoundUploadDto, UpsertRoundResponse } from "@golps/contracts";
import { fromPg, ServiceError } from "@/server/errors";

// Rondas del jugador logueado. RLS garantiza que cada uno ve y escribe solo las suyas.

export async function upsertRound(db: SupabaseClient, round: RoundUploadDto): Promise<UpsertRoundResponse> {
  const { data, error } = await db.rpc("upsert_round", { p: round });
  if (error) throw fromPg(error, "No se pudo guardar la ronda");
  return data as UpsertRoundResponse;
}

interface SummaryRow {
  id: string;
  course_id: string;
  course_name: string | null;
  tee: RoundSummaryDto["tee"];
  status: RoundSummaryDto["status"];
  started_at: string;
  finished_at: string | null;
  holes_played: number;
  strokes: number;
  putts: number;
  par_played: number;
}

export async function listMyRounds(db: SupabaseClient, q: { courseId?: string; limit: number }): Promise<RoundSummaryDto[]> {
  let query = db
    .from("my_rounds_v")
    .select("id, course_id, course_name, tee, status, started_at, finished_at, holes_played, strokes, putts, par_played")
    .order("started_at", { ascending: false })
    .limit(q.limit);
  if (q.courseId) query = query.eq("course_id", q.courseId);
  const { data, error } = await query.returns<SummaryRow[]>();
  if (error) throw fromPg(error, "No se pudo cargar el historial");
  return (data ?? []).map((r) => ({
    id: r.id,
    courseId: r.course_id,
    courseName: r.course_name,
    tee: r.tee,
    status: r.status,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    holesPlayed: r.holes_played,
    strokes: r.strokes,
    putts: r.putts,
    parPlayed: r.par_played,
  }));
}

interface ShotRow {
  hole_number: number;
  seq: number;
  lat: number;
  lng: number;
  accuracy_m: number | null;
  taken_at: string;
}

export async function getMyRound(db: SupabaseClient, id: string): Promise<RoundUploadDto> {
  const [roundRes, holesRes, shotsRes] = await Promise.all([
    db
      .from("rounds")
      .select("id, course_id, course_name, tee, start_hole, current_hole, status, started_at, finished_at, client_updated_at, updated_at")
      .eq("id", id)
      .maybeSingle(),
    db.from("round_holes").select("hole_number, par_snapshot, strokes, putts").eq("round_id", id).order("hole_number"),
    db
      .from("my_round_shots_v")
      .select("hole_number, seq, lat, lng, accuracy_m, taken_at")
      .eq("round_id", id)
      .order("hole_number")
      .order("seq")
      .returns<ShotRow[]>(),
  ]);
  if (roundRes.error) throw fromPg(roundRes.error);
  if (!roundRes.data) throw new ServiceError("Ronda no encontrada", "not_found");
  if (holesRes.error) throw fromPg(holesRes.error);
  if (shotsRes.error) throw fromPg(shotsRes.error);
  const shotsByHole = new Map<number, NonNullable<RoundUploadDto["holes"][number]["shots"]>>();
  for (const s of shotsRes.data ?? []) {
    const list = shotsByHole.get(s.hole_number) ?? [];
    list.push({ lat: s.lat, lng: s.lng, accuracy_m: s.accuracy_m, taken_at: new Date(s.taken_at).toISOString() });
    shotsByHole.set(s.hole_number, list);
  }
  const r = roundRes.data as {
    id: string; course_id: string; course_name: string | null; tee: RoundUploadDto["tee"]; start_hole: number; current_hole: number | null;
    status: string; started_at: string; finished_at: string | null; client_updated_at: string | null; updated_at: string;
  };
  return {
    id: r.id,
    course_id: r.course_id,
    course_name: r.course_name ?? "",
    tee: r.tee,
    start_hole: r.start_hole,
    current_hole: r.current_hole ?? r.start_hole,
    status: r.status === "finished" ? "finished" : "in_progress",
    started_at: new Date(r.started_at).toISOString(),
    finished_at: r.finished_at ? new Date(r.finished_at).toISOString() : null,
    updated_at: new Date(r.client_updated_at ?? r.updated_at).toISOString(),
    holes: ((holesRes.data ?? []) as { hole_number: number; par_snapshot: number; strokes: number; putts: number | null }[]).map((h) => ({
      hole_number: h.hole_number,
      par: h.par_snapshot,
      strokes: h.strokes,
      putts: h.putts ?? 0,
      ...(shotsByHole.has(h.hole_number) ? { shots: shotsByHole.get(h.hole_number) } : {}),
    })),
  };
}

/** Borra una ronda del usuario (con sus hoyos y golpes). Idempotente: si no existe, no falla. */
export async function deleteMyRound(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from("rounds").delete().eq("id", id);
  if (error) throw fromPg(error, "No se pudo eliminar la ronda");
}
