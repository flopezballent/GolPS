import "server-only";
import type { CourseFeature, LatLng, TeeColor } from "@golps/core";
import { loadCourseFeatures } from "./player";
import type { ClubWithCourses, CourseDetail, CourseSummary, HoleDetail, PointMeta } from "@/lib/domain";
import { createClient } from "@/lib/supabase/server";
import { isSuperadmin, requireUser } from "@/server/auth";
import { fromPg, ServiceError } from "@/server/errors";

// Capa de datos de canchas. La usan las Server Actions del panel y (fase 2) la API REST.
// Siempre con el cliente del usuario: la autorización la resuelve RLS en Postgres.

interface CourseRow {
  id: string;
  club_id: string;
  club_name: string | null;
  name: string;
  holes_count: number;
  city: string | null;
  address: string | null;
  is_active: boolean;
  location: LatLng | null;
}

interface HoleRow {
  id: string;
  course_id: string;
  number: number;
  par: number;
  handicap: number | null;
  tee: LatLng | null;
  tees: Partial<Record<TeeColor, LatLng>> | null;
  green: LatLng[] | null;
  tips: string | null;
  tee_meta: PointMeta | null;
  green_meta: PointMeta | null;
  is_complete: boolean;
}

const COURSE_COLS = "id, club_id, club_name, name, holes_count, city, address, is_active, location";
const HOLE_COLS = "id, course_id, number, par, handicap, tee, tees, green, tips, tee_meta, green_meta, is_complete";

function toCourse(r: CourseRow, completeHoles: number): CourseSummary {
  return {
    id: r.id,
    clubId: r.club_id,
    clubName: r.club_name,
    name: r.name,
    holesCount: r.holes_count === 9 ? 9 : 18,
    city: r.city,
    address: r.address,
    isActive: r.is_active,
    location: r.location,
    completeHoles,
  };
}

function toHole(r: HoleRow): HoleDetail {
  return {
    id: r.id,
    courseId: r.course_id,
    number: r.number,
    par: r.par,
    handicap: r.handicap,
    tee: r.tee,
    tees: r.tees ?? {},
    green: r.green,
    tips: r.tips,
    teeMeta: r.tee_meta,
    greenMeta: r.green_meta,
    isComplete: r.is_complete,
  };
}

/** Clubes que administra el usuario (todos si es superadmin), con sus canchas. */
export async function listAdminClubs(): Promise<ClubWithCourses[]> {
  const user = await requireUser();
  const supabase = await createClient();

  let clubsQuery = supabase.from("clubs").select("id, name, city").order("name");
  if (!(await isSuperadmin())) {
    const { data: memberships, error } = await supabase.from("club_members").select("club_id").eq("user_id", user.id);
    if (error) throw fromPg(error);
    const ids = (memberships ?? []).map((m) => m.club_id as string);
    if (ids.length === 0) return [];
    clubsQuery = clubsQuery.in("id", ids);
  }
  const { data: clubs, error: clubsErr } = await clubsQuery;
  if (clubsErr) throw fromPg(clubsErr);
  if (!clubs?.length) return [];

  const clubIds = clubs.map((c) => c.id as string);
  const { data: courses, error: coursesErr } = await supabase
    .from("courses_v")
    .select(COURSE_COLS)
    .in("club_id", clubIds)
    .order("name")
    .returns<CourseRow[]>();
  if (coursesErr) throw fromPg(coursesErr);

  const courseIds = (courses ?? []).map((c) => c.id);
  const completeByCourse = new Map<string, number>();
  if (courseIds.length) {
    const { data: holes, error } = await supabase
      .from("holes_v")
      .select("course_id, is_complete")
      .in("course_id", courseIds)
      .returns<{ course_id: string; is_complete: boolean }[]>();
    if (error) throw fromPg(error);
    for (const h of holes ?? []) {
      if (h.is_complete) completeByCourse.set(h.course_id, (completeByCourse.get(h.course_id) ?? 0) + 1);
    }
  }

  return clubs.map((c) => ({
    id: c.id as string,
    name: c.name as string,
    city: (c.city as string | null) ?? null,
    courses: (courses ?? []).filter((co) => co.club_id === c.id).map((co) => toCourse(co, completeByCourse.get(co.id) ?? 0)),
  }));
}

/** Crea un club y deja al usuario como dueño. Devuelve el id del club. */
export async function createClub(input: { name: string; city: string | null }): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_club", { p_name: input.name, p_city: input.city });
  if (error) throw fromPg(error, "No se pudo crear el club");
  return data as string;
}

export async function getClubName(clubId: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("clubs").select("name").eq("id", clubId).single();
  if (error) throw fromPg(error);
  return data.name as string;
}

/** Cancha del club (cada club tiene una sola), o null si todavía no la cargó. */
export async function getClubCourseId(clubId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("courses").select("id").eq("club_id", clubId).maybeSingle();
  if (error) throw fromPg(error);
  return (data?.id as string | undefined) ?? null;
}

/** Cancha con todos sus hoyos. Lanza not_found si no existe o no es visible. */
export async function getCourseDetail(courseId: string): Promise<CourseDetail> {
  const supabase = await createClient();
  const [courseRes, holesRes, features] = await Promise.all([
    supabase.from("courses_v").select(COURSE_COLS).eq("id", courseId).returns<CourseRow[]>().maybeSingle(),
    supabase.from("holes_v").select(HOLE_COLS).eq("course_id", courseId).order("number").returns<HoleRow[]>(),
    loadCourseFeatures(supabase, courseId),
  ]);
  if (courseRes.error) throw fromPg(courseRes.error);
  if (!courseRes.data) throw new ServiceError("Cancha no encontrada", "not_found");
  if (holesRes.error) throw fromPg(holesRes.error);
  const holes = (holesRes.data ?? []).map(toHole);
  return { ...toCourse(courseRes.data, holes.filter((h) => h.isComplete).length), holes, features };
}

export async function canEditCourse(courseId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("can_edit_course", { p_course_id: courseId });
  return data === true;
}

export interface CourseInput {
  name: string;
  holesCount: 9 | 18;
  city?: string | null;
  address?: string | null;
  location?: LatLng | null;
}

export async function createCourse(clubId: string, input: CourseInput): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_course", {
    p_club_id: clubId,
    p_name: input.name,
    p_holes_count: input.holesCount,
    p_location: input.location ?? null,
    p_city: input.city ?? null,
    p_address: input.address ?? null,
  });
  if (error) throw fromPg(error, "No se pudo crear la cancha");
  return data as string;
}

export async function updateCourse(courseId: string, input: CourseInput): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_course", {
    p_course_id: courseId,
    p_name: input.name,
    p_holes_count: input.holesCount,
    p_location: input.location ?? null,
    p_city: input.city ?? null,
    p_address: input.address ?? null,
  });
  if (error) throw fromPg(error, "No se pudo guardar la cancha");
}

export async function deleteCourse(courseId: string): Promise<void> {
  const supabase = await createClient();
  const { error, count } = await supabase.from("courses").delete({ count: "exact" }).eq("id", courseId);
  if (error) throw fromPg(error, "No se pudo borrar la cancha");
  if (!count) throw new ServiceError("No tenés permiso para borrar esta cancha", "forbidden");
}

export type PointUpdate = (LatLng & { source?: "map" | "gps"; accuracy_m?: number }) | null;

export interface HoleInput {
  par: number;
  handicap: number | null;
  /** Solo se modifican las claves presentes; null borra. */
  changes: {
    tee?: PointUpdate;
    /** Salidas por color: la que viene se crea o mueve; null la borra. */
    tees?: Partial<Record<TeeColor, PointUpdate>>;
    green?: LatLng[] | null;
    tips?: string | null;
  };
}

export async function saveHole(holeId: string, input: HoleInput): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_hole", {
    p_hole_id: holeId,
    p_par: input.par,
    p_handicap: input.handicap,
    p_changes: input.changes,
  });
  if (error) throw fromPg(error, "No se pudo guardar el hoyo");
}

export async function setCourseActive(courseId: string, active: boolean): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_course_active", { p_course_id: courseId, p_active: active });
  if (error) throw fromPg(error, "No se pudo cambiar el estado de la cancha");
}

/** Guarda la capa completa de elementos de la cancha (reemplaza los anteriores). */
export async function saveCourseFeatures(courseId: string, features: CourseFeature[]): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_course_features", {
    p_course_id: courseId,
    p_features: features.map((f) => ({ kind: f.kind, name: f.name ?? null, coords: f.coords })),
  });
  if (error) throw fromPg(error, "No se pudieron guardar los elementos de la cancha");
}

