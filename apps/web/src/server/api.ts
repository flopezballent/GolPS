import "server-only";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import type { ZodError } from "zod";
import { assertSupabaseEnv, env } from "@/lib/env";
import { createClient as createCookieClient } from "@/lib/supabase/server";
import { ServiceError } from "@/server/errors";

/**
 * Cliente de Supabase para la API REST:
 * - `Authorization: Bearer <access_token>` → apps nativas / relojes.
 * - sin header → sesión por cookies (web) o anónimo.
 * En ambos casos las consultas pasan por RLS.
 */
export async function apiClient(request: NextRequest): Promise<SupabaseClient> {
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) {
    assertSupabaseEnv();
    return createSupabaseClient(env.supabaseUrl, env.supabaseAnonKey, {
      global: { headers: { Authorization: auth } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return createCookieClient();
}

/** Cliente + usuario verificado; null si no hay sesión válida. */
export async function apiUser(request: NextRequest): Promise<{ db: SupabaseClient; userId: string } | null> {
  const db = await apiClient(request);
  const auth = request.headers.get("authorization");
  const token = auth?.toLowerCase().startsWith("bearer ") ? auth.slice(7) : undefined;
  const { data } = await db.auth.getClaims(token);
  const sub = data?.claims?.sub;
  return sub ? { db, userId: sub } : null;
}

export const unauthorized = () => apiError("unauthorized", "Necesitás ingresar", 401);

const STATUS: Record<ServiceError["code"], number> = {
  invalid: 400,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  internal: 500,
};

export function apiError(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export function invalidParams(err: ZodError) {
  const first = err.issues[0];
  return apiError("invalid", first ? `${first.path.join(".") || "params"}: ${first.message}` : "Parámetros inválidos", 400);
}

/** Envuelve un handler: traduce ServiceError a respuestas JSON con el status correcto. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ServiceError) return apiError(e.code, e.message, STATUS[e.code]);
    console.error("[api]", e);
    return apiError("internal", "Error interno", 500);
  }
}
