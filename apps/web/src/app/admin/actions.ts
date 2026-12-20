"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { FEATURE_KINDS, minPoints, ringProblem, type RingProblem } from "@golps/core";
import * as courses from "@/server/services/courses";
import { ServiceError } from "@/server/errors";

export type ActionResult = { ok: true } | { ok: false, error: string };

const latLng = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

const courseSchema = z.object({
  name: z.string().trim().min(2, "El nombre es muy corto").max(120),
  holesCount: z.coerce.number().pipe(z.union([z.literal(9), z.literal(18)])),
  city: z.string().trim().max(120).optional().transform((v) => v || null),
  address: z.string().trim().max(200).optional().transform((v) => v || null),
  location: z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const parsed = latLng.safeParse(JSON.parse(v));
      if (!parsed.success) {
        ctx.addIssue({ code: "custom", message: "Ubicación inválida" });
        return z.NEVER;
      }
      return parsed.data;
    }),
});

function parseCourseForm(formData: FormData) {
  return courseSchema.safeParse({
    name: formData.get("name"),
    holesCount: formData.get("holesCount"),
    city: formData.get("city") ?? undefined,
    address: formData.get("address") ?? undefined,
    location: formData.get("location") ?? undefined,
  });
}

function fail(e: unknown): ActionResult {
  if (e instanceof ServiceError) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "Ocurrió un error inesperado" };
}

const clubSchema = z.object({
  name: z.string().trim().min(2, "El nombre es muy corto").max(120),
  city: z.string().trim().max(120).optional().transform((v) => v || null),
});

export async function createClubAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = clubSchema.safeParse({ name: formData.get("name"), city: formData.get("city") ?? undefined });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  let id: string;
  try {
    id = await courses.createClub(parsed.data);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin");
  redirect(`/admin/clubs/${id}/courses/new`);
}

export async function createCourseAction(clubId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseCourseForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  let id: string;
  try {
    id = await courses.createCourse(clubId, parsed.data);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin");
  redirect(`/admin/courses/${id}`);
}

export async function updateCourseAction(courseId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseCourseForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  try {
    await courses.updateCourse(courseId, parsed.data);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin");
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

export async function deleteCourseAction(courseId: string): Promise<ActionResult> {
  try {
    await courses.deleteCourse(courseId);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin");
  redirect("/admin");
}

const pointUpdate = latLng
  .extend({ source: z.enum(["map", "gps"]).optional(), accuracy_m: z.number().positive().max(1000).optional() })
  .nullable();

const holeSchema = z.object({
  par: z.number().int().min(3).max(6),
  handicap: z.number().int().min(1).max(18).nullable(),
  changes: z.object({
    tee: pointUpdate.optional(),
    tees: z
      .object({ black: pointUpdate.optional(), blue: pointUpdate.optional(), white: pointUpdate.optional(), red: pointUpdate.optional() })
      .optional(),
    green: z.array(latLng).min(3, "El green necesita al menos 3 puntos").max(200).nullable().optional(),
    tips: z.string().max(2000, "Los tips pueden tener hasta 2000 caracteres").nullable().optional(),
  }),
});

const RING_PROBLEM_MESSAGES: Record<RingProblem, string> = {
  too_few_points: "El green necesita al menos 3 puntos",
  self_intersecting: "El contorno del green se cruza consigo mismo: mové los vértices para que no se crucen",
  too_small: "El green es demasiado chico (menos de 50 m²)",
  too_large: "El green es demasiado grande (más de 3000 m²): revisá los vértices",
  too_long: "El green mide más de 90 m de punta a punta: probablemente hay un vértice fuera de lugar",
};

export async function saveHoleAction(courseId: string, holeId: string, input: unknown): Promise<ActionResult> {
  const parsed = holeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const green = parsed.data.changes.green;
  const problem = green ? ringProblem(green) : null;
  if (problem) return { ok: false, error: RING_PROBLEM_MESSAGES[problem] };
  try {
    await courses.saveHole(holeId, parsed.data);
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/admin/courses/${courseId}`, "layout");
  revalidatePath("/admin");
  return { ok: true };
}

export async function setCourseActiveAction(courseId: string, active: boolean): Promise<ActionResult> {
  try {
    await courses.setCourseActive(courseId, active);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin");
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

const featureSchema = z
  .object({
    kind: z.enum(FEATURE_KINDS),
    name: z.string().trim().max(80).nullable().optional(),
    coords: z.array(latLng).min(1).max(500),
  })
  .refine((f) => f.coords.length >= minPoints(f.kind), { message: "Una línea necesita al menos 2 puntos y un polígono, 3." });

export async function saveCourseFeaturesAction(courseId: string, input: unknown): Promise<ActionResult> {
  const parsed = z.array(featureSchema).max(500).safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  try {
    await courses.saveCourseFeatures(courseId, parsed.data);
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/admin/courses/${courseId}`, "layout");
  return { ok: true };
}

