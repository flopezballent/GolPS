import { z } from "zod";
import { ListCoursesQuerySchema } from "./schemas";

// Todos los esquemas con `.meta({ id })` se registran en z.globalRegistry y se emiten como
// components/schemas; los endpoints los referencian con $ref.
const refUri = (id: string) => `#/components/schemas/${id}`;
const ref = (id: string) => ({ $ref: refUri(id) });

function queryParams(s: z.ZodObject) {
  const json = z.toJSONSchema(s, { target: "openapi-3.0", io: "input", unrepresentable: "any" }) as {
    properties?: Record<string, { description?: string } & Record<string, unknown>>;
    required?: string[];
  };
  return Object.entries(json.properties ?? {}).map(([name, prop]) => ({
    name,
    in: "query",
    required: json.required?.includes(name) ?? false,
    description: prop.description,
    schema: prop,
  }));
}

const jsonBody = (id: string, description: string) => ({ description, content: { "application/json": { schema: ref(id) } } });
const errorResponses = {
  "400": jsonBody("Error", "Parámetros inválidos"),
  "404": jsonBody("Error", "No encontrado"),
  "500": jsonBody("Error", "Error interno"),
};

/** Documento OpenAPI 3.0 de la API pública de GolPS. */
export function openApiDocument(serverUrl = "/") {
  const { schemas } = z.toJSONSchema(z.globalRegistry, { target: "openapi-3.0", uri: refUri, unrepresentable: "any" });
  return {
    openapi: "3.0.3",
    info: {
      title: "GolPS API",
      version: "1.0.0",
      description:
        "API pública de GolPS. Solo se listan canchas activas. Coordenadas WGS84 (lat/lng). " +
        "Autenticación opcional con `Authorization: Bearer <access_token de Supabase>` para endpoints de usuario.",
    },
    servers: [{ url: serverUrl }],
    paths: {
      "/api/v1/courses": {
        get: {
          operationId: "listCourses",
          summary: "Canchas activas, por cercanía y/o nombre",
          tags: ["Canchas"],
          parameters: queryParams(ListCoursesQuerySchema),
          responses: { "200": jsonBody("ListCoursesResponse", "Listado de canchas"), ...errorResponses },
        },
      },
      "/api/v1/courses/{courseId}": {
        get: {
          operationId: "getCourse",
          summary: "Cancha con sus hoyos y puntos",
          tags: ["Canchas"],
          parameters: [{ name: "courseId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { "200": jsonBody("GetCourseResponse", "Cancha con hoyos"), ...errorResponses },
        },
      },
    },
    components: { schemas },
  };
}
