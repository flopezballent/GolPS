import { describe, expect, it } from "vitest";
import { openApiDocument } from "./openapi";
import { ListCoursesQuerySchema } from "./schemas";

describe("openApiDocument", () => {
  it("genera un documento con los endpoints y los esquemas referenciados", () => {
    const doc = openApiDocument();
    expect(doc.openapi).toBe("3.0.3");
    expect(Object.keys(doc.paths)).toEqual(["/api/v1/courses", "/api/v1/courses/{courseId}", "/api/v1/rounds/{roundId}", "/api/v1/me", "/api/v1/me/rounds", "/api/v1/me/rounds/{roundId}"]);
    expect(Object.keys(doc.components.schemas)).toEqual(expect.arrayContaining(["CourseSummary", "CourseDetail", "Hole", "LatLng", "Polygon"]));
    const params = doc.paths["/api/v1/courses"].get.parameters.map((p) => p.name);
    expect(params).toEqual(["lat", "lng", "q", "limit"]);
    // Las respuestas referencian components/schemas en lugar de repetir esquemas inline.
    const body = JSON.stringify(doc.paths["/api/v1/courses"].get.responses["200"]);
    expect(body).toContain("#/components/schemas/ListCoursesResponse");
  });
});

describe("ListCoursesQuerySchema", () => {
  it("convierte strings de la query y aplica defaults", () => {
    expect(ListCoursesQuerySchema.parse({ lat: "-37.3", lng: "-59.1" })).toEqual({ lat: -37.3, lng: -59.1, limit: 20 });
    expect(ListCoursesQuerySchema.safeParse({ lat: "200" }).success).toBe(false);
  });
});

import { RoundUploadSchema } from "./schemas";

describe("RoundUploadSchema", () => {
  it("acepta lo que genera roundToUpload (fechas ISO con milisegundos, finished_at null)", () => {
    const sample = {
      id: "11111111-1111-4111-8111-111111111111",
      course_id: "00000000-0000-4000-a000-000000000101",
      course_name: "El Valle de Tandil",
      start_hole: 10,
      current_hole: 11,
      status: "in_progress",
      started_at: new Date(Date.UTC(2026, 11, 12, 13)).toISOString(),
      finished_at: null,
      updated_at: new Date(Date.UTC(2026, 11, 12, 13, 5, 1, 234)).toISOString(),
      holes: [{ hole_number: 10, par: 4, strokes: 5, putts: 2 }],
    };
    expect(sample.updated_at).toContain(".234Z");
    expect(RoundUploadSchema.safeParse(sample).success).toBe(true);
  });

  it("rechaza golpes en 0 y hoyos fuera de rango", () => {
    const base = { id: "11111111-1111-4111-8111-111111111111", course_id: "00000000-0000-4000-a000-000000000101", course_name: "", start_hole: 1, current_hole: 1, status: "finished", started_at: "2026-12-12T13:00:00.000Z", finished_at: "2026-12-12T14:00:00.000Z", updated_at: "2026-12-12T14:00:00.000Z" };
    expect(RoundUploadSchema.safeParse({ ...base, holes: [{ hole_number: 1, par: 4, strokes: 0, putts: 0 }] }).success).toBe(false);
    expect(RoundUploadSchema.safeParse({ ...base, holes: [{ hole_number: 19, par: 4, strokes: 4, putts: 2 }] }).success).toBe(false);
  });
});
