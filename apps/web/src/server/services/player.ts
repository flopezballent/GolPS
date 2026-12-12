import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CourseDetailDto, CourseSummaryDto, ListCoursesQuery } from "@golps/contracts";
import type { HolePointKind, LatLng } from "@golps/core";
import { fromPg, ServiceError } from "@/server/errors";

// Datos para el flujo del jugador. Lo consume la API REST (web, mobile, relojes).

interface NearbyRow {
  id: string;
  name: string;
  club_name: string | null;
  city: string | null;
  holes_count: number;
  location: LatLng | null;
  distance_m: number | null;
}

export async function listActiveCourses(db: SupabaseClient, q: ListCoursesQuery): Promise<CourseSummaryDto[]> {
  const { data, error } = await db.rpc("nearby_courses", {
    p_lat: q.lat ?? null,
    p_lng: q.lng ?? null,
    p_query: q.q?.trim() || null,
    p_limit: q.limit,
  });
  if (error) throw fromPg(error, "No se pudieron cargar las canchas");
  return ((data ?? []) as NearbyRow[]).map((r) => ({
    id: r.id,
    name: r.name,
    clubName: r.club_name,
    city: r.city,
    holesCount: r.holes_count === 9 ? 9 : 18,
    location: r.location,
    distanceM: r.distance_m == null ? null : Math.round(r.distance_m),
  }));
}

export async function getCourseForPlay(db: SupabaseClient, courseId: string): Promise<CourseDetailDto> {
  const [courseRes, holesRes] = await Promise.all([
    db.from("courses_v").select("id, name, club_name, city, holes_count, location, is_active").eq("id", courseId).maybeSingle(),
    db.from("holes_v").select("number, par, handicap, points").eq("course_id", courseId).order("number"),
  ]);
  if (courseRes.error) throw fromPg(courseRes.error);
  if (!courseRes.data) throw new ServiceError("Cancha no encontrada", "not_found");
  if (holesRes.error) throw fromPg(holesRes.error);
  const c = courseRes.data as {
    id: string; name: string; club_name: string | null; city: string | null; holes_count: number; location: LatLng | null;
  };
  type HoleRow = { number: number; par: number; handicap: number | null; points: Record<HolePointKind, LatLng | null> };
  return {
    id: c.id,
    name: c.name,
    clubName: c.club_name,
    city: c.city,
    holesCount: c.holes_count === 9 ? 9 : 18,
    location: c.location,
    holes: ((holesRes.data ?? []) as HoleRow[]).map((h) => ({
      number: h.number,
      par: h.par,
      handicap: h.handicap,
      points: {
        tee: h.points.tee ?? null,
        green_front: h.points.green_front ?? null,
        green_center: h.points.green_center ?? null,
        green_back: h.points.green_back ?? null,
      },
    })),
  };
}
