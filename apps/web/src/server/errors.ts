import "server-only";

export class ServiceError extends Error {
  constructor(
    message: string,
    public readonly code: "not_found" | "forbidden" | "invalid" | "conflict" | "internal" = "internal",
  ) {
    super(message);
  }
}

interface PgError {
  code?: string;
  message?: string;
  details?: string;
}

/** Traduce errores de PostgREST/Postgres a mensajes para el usuario. */
export function fromPg(err: PgError, fallback = "Ocurrió un error inesperado"): ServiceError {
  switch (err.code) {
    case "42501":
      return new ServiceError("No tenés permiso para hacer esto", "forbidden");
    case "23503":
      return new ServiceError("No se puede borrar: hay datos que dependen de esto (por ejemplo, rondas jugadas)", "conflict");
    case "23505":
      return new ServiceError("Ya existe un registro con esos datos", "conflict");
    case "23514":
    case "22023":
    case "22P02":
      return new ServiceError(err.message ?? "Datos inválidos", "invalid");
    case "PGRST116":
      return new ServiceError("No encontrado", "not_found");
    default:
      console.error("[supabase]", err);
      return new ServiceError(fallback);
  }
}
