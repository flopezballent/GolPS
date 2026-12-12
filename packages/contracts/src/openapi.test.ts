import { describe, expect, it } from "vitest";
import { openApiDocument } from "./openapi";
import { ListCoursesQuerySchema } from "./schemas";

describe("openApiDocument", () => {
  it("genera un documento con los endpoints y los esquemas referenciados", () => {
    const doc = openApiDocument();
    expect(doc.openapi).toBe("3.0.3");
    expect(Object.keys(doc.paths)).toEqual(["/api/v1/courses", "/api/v1/courses/{courseId}"]);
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
