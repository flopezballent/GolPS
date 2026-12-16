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
    tee: LatLngSchema.nullable().describe("Salida principal (la primera cargada entre Blancas, Azules, Negras, Rojas)."),
    tees: z
      .object({
        black: LatLngSchema.optional(),
        blue: LatLngSchema.optional(),
        white: LatLngSchema.optional(),
        red: LatLngSchema.optional(),
      })
      .describe("Salidas por color. Si falta la del color del jugador, se usa `tee`."),
    tips: z.string().nullable().describe("Consejos del club para jugar el hoyo."),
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

export const CourseFeatureSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(["ob", "bunker", "water", "tree", "marker"]).describe("ob = fuera de límite (línea); bunker/water = polígono; tree/marker = punto."),
    name: z.string().nullable(),
    coords: z.array(LatLngSchema).min(1).describe("Línea: 2+ puntos · polígono: 3+ vértices · punto: 1."),
  })
  .meta({ id: "CourseFeature" });

export const CourseDetailSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    clubName: z.string().nullable(),
    city: z.string().nullable(),
    holesCount: z.union([z.literal(9), z.literal(18)]),
    location: LatLngSchema.nullable(),
    holes: z.array(HoleSchema),
    features: z
      .array(CourseFeatureSchema)
      .describe("Elementos de la cancha, comunes a todos los hoyos (fuera de límite, bunkers, agua…)."),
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

// ── Rondas (requieren sesión) ──
export const RoundShotSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    accuracy_m: z.number().min(0).max(10000).nullable(),
    taken_at: z.iso.datetime(),
  })
  .meta({ id: "RoundShot", description: "Golpe marcado: posición desde la que se pegó (en orden de juego)." });

export const RoundHoleSchema = z
  .object({
    hole_number: z.number().int().min(1).max(18),
    par: z.number().int().min(3).max(6),
    strokes: z.number().int().min(1).max(30),
    putts: z.number().int().min(0).max(30),
    shots: z.array(RoundShotSchema).max(30).optional(),
  })
  .meta({ id: "RoundHole" });

export const RoundUploadSchema = z
  .object({
    id: z.uuid().describe("Generado en el dispositivo: subir dos veces la misma ronda es idempotente."),
    course_id: z.uuid(),
    course_name: z.string().max(200),
    tee: z.enum(["black", "blue", "white", "red"]).nullable().default(null).describe("Tee de salida (Negras/Azules/Blancas/Rojas)."),
    start_hole: z.number().int().min(1).max(18),
    current_hole: z.number().int().min(1).max(18),
    status: z.enum(["in_progress", "finished"]),
    started_at: z.iso.datetime(),
    finished_at: z.iso.datetime().nullable(),
    updated_at: z.iso.datetime().describe("Versión en el dispositivo; el servidor ignora versiones más viejas."),
    holes: z.array(RoundHoleSchema).max(18),
  })
  .meta({ id: "RoundUpload" });

export const RoundSummarySchema = z
  .object({
    id: z.uuid(),
    courseId: z.uuid(),
    courseName: z.string().nullable(),
    tee: z.enum(["black", "blue", "white", "red"]).nullable(),
    status: z.enum(["in_progress", "finished", "abandoned"]),
    startedAt: z.string(),
    finishedAt: z.string().nullable(),
    holesPlayed: z.number().int(),
    strokes: z.number().int(),
    putts: z.number().int(),
    parPlayed: z.number().int(),
  })
  .meta({ id: "RoundSummary" });

export const UpsertRoundResponseSchema = z.object({ id: z.uuid(), applied: z.boolean() }).meta({ id: "UpsertRoundResponse" });
export const ListMyRoundsQuerySchema = z.object({
  courseId: z.uuid().optional().describe("Solo las rondas de esta cancha."),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
export const ListMyRoundsResponseSchema = z.object({ rounds: z.array(RoundSummarySchema) }).meta({ id: "ListMyRoundsResponse" });
export const GetMyRoundResponseSchema = z.object({ round: RoundUploadSchema }).meta({ id: "GetMyRoundResponse" });

export type RoundUploadDto = z.infer<typeof RoundUploadSchema>;
export type RoundSummaryDto = z.infer<typeof RoundSummarySchema>;
export type UpsertRoundResponse = z.infer<typeof UpsertRoundResponseSchema>;
export type ListMyRoundsResponse = z.infer<typeof ListMyRoundsResponseSchema>;
export type GetMyRoundResponse = z.infer<typeof GetMyRoundResponseSchema>;
