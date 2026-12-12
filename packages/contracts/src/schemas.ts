import { z } from "zod";

export const LatLngSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  .meta({ id: "LatLng", description: "Coordenada WGS84." });

export const PolygonSchema = z
  .array(LatLngSchema)
  .min(3)
  .meta({ id: "Polygon", description: "Anillo de vértices (sin repetir el primero al final)." });

export const HoleSchema = z
  .object({
    number: z.number().int().min(1).max(18),
    par: z.number().int().min(3).max(6),
    handicap: z.number().int().min(1).max(18).nullable(),
    tee: LatLngSchema.nullable(),
    green: PolygonSchema.nullable().describe(
      "Polígono del green. Entrada/centro/fondo se calculan desde la posición del jugador: punto más cercano, centroide y punto más lejano.",
    ),
  })
  .meta({ id: "Hole" });

export const CourseSummarySchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    clubName: z.string().nullable(),
    city: z.string().nullable(),
    holesCount: z.union([z.literal(9), z.literal(18)]),
    location: LatLngSchema.nullable(),
    distanceM: z.number().nullable().describe("Distancia desde la posición consultada, en metros."),
  })
  .meta({ id: "CourseSummary" });

export const CourseDetailSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    clubName: z.string().nullable(),
    city: z.string().nullable(),
    holesCount: z.union([z.literal(9), z.literal(18)]),
    location: LatLngSchema.nullable(),
    holes: z.array(HoleSchema),
  })
  .meta({ id: "CourseDetail" });

export const ErrorSchema = z
  .object({
    error: z.object({ code: z.string(), message: z.string() }),
  })
  .meta({ id: "Error" });

// ── Requests ──
export const ListCoursesQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional().describe("Latitud del jugador (ordena por cercanía)."),
  lng: z.coerce.number().min(-180).max(180).optional().describe("Longitud del jugador."),
  q: z.string().trim().max(80).optional().describe("Búsqueda por nombre de cancha, club o ciudad."),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ── Responses ──
export const ListCoursesResponseSchema = z.object({ courses: z.array(CourseSummarySchema) }).meta({ id: "ListCoursesResponse" });
export const GetCourseResponseSchema = z.object({ course: CourseDetailSchema }).meta({ id: "GetCourseResponse" });

export type LatLngDto = z.infer<typeof LatLngSchema>;
export type HoleDto = z.infer<typeof HoleSchema>;
export type CourseSummaryDto = z.infer<typeof CourseSummarySchema>;
export type CourseDetailDto = z.infer<typeof CourseDetailSchema>;
export type ListCoursesQuery = z.infer<typeof ListCoursesQuerySchema>;
export type ListCoursesResponse = z.infer<typeof ListCoursesResponseSchema>;
export type GetCourseResponse = z.infer<typeof GetCourseResponseSchema>;
export type ApiError = z.infer<typeof ErrorSchema>;
