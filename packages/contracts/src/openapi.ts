import { z } from "zod";
import { ListCoursesQuerySchema, ListMyRoundsQuerySchema } from "./schemas";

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
  "401": jsonBody("Error", "Requiere sesión"),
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
      "/api/v1/rounds/{roundId}": {
        put: {
          operationId: "upsertRound",
          summary: "Subir o actualizar una ronda completa (idempotente)",
          tags: ["Rondas"],
          security: [{ bearerAuth: [] }],
          parameters: [{ name: "roundId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          requestBody: { required: true, content: { "application/json": { schema: ref("RoundUpload") } } },
          responses: { "200": jsonBody("UpsertRoundResponse", "applied=false si el servidor ya tenía una versión igual o más nueva"), ...errorResponses },
        },
      },
      "/api/v1/me": {
        delete: {
          operationId: "deleteMyAccount",
          summary: "Eliminar la cuenta del usuario con todas sus rondas y golpes (no se puede deshacer)",
          tags: ["Cuenta"],
          security: [{ bearerAuth: [] }],
          responses: { "204": { description: "Cuenta eliminada" }, ...errorResponses },
        },
      },
      "/api/v1/me/rounds": {
        get: {
          operationId: "listMyRounds",
          summary: "Historial de rondas del usuario",
          tags: ["Rondas"],
          security: [{ bearerAuth: [] }],
          parameters: queryParams(ListMyRoundsQuerySchema),
          responses: { "200": jsonBody("ListMyRoundsResponse", "Rondas, más recientes primero"), ...errorResponses },
        },
      },
      "/api/v1/me/rounds/{roundId}": {
        get: {
          operationId: "getMyRound",
          summary: "Una ronda del usuario con todos sus hoyos",
          tags: ["Rondas"],
          security: [{ bearerAuth: [] }],
          parameters: [{ name: "roundId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { "200": jsonBody("GetMyRoundResponse", "Ronda"), ...errorResponses },
        },
        delete: {
          operationId: "deleteMyRound",
          summary: "Eliminar una ronda del usuario con sus hoyos y golpes (idempotente)",
          tags: ["Rondas"],
          security: [{ bearerAuth: [] }],
          parameters: [{ name: "roundId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { "204": { description: "Ronda eliminada (o ya no existía)" }, ...errorResponses },
        },
      },
    },
    components: {
      schemas,
      securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", description: "access_token de Supabase Auth" } },
    },
  };
}
