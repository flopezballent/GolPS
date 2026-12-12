import { NextResponse, type NextRequest } from "next/server";
import { RoundUploadSchema, type UpsertRoundResponse } from "@golps/contracts";
import { apiError, apiUser, handle, invalidParams, unauthorized } from "@/server/api";
import { upsertRound } from "@/server/services/rounds";

/** PUT /api/v1/rounds/{roundId} — sube o actualiza una ronda completa del usuario (idempotente). */
export async function PUT(request: NextRequest, ctx: RouteContext<"/api/v1/rounds/[roundId]">) {
  return handle(async () => {
    const session = await apiUser(request);
    if (!session) return unauthorized();
    const { roundId } = await ctx.params;
    const body = await request.json().catch(() => null);
    const parsed = RoundUploadSchema.safeParse(body);
    if (!parsed.success) return invalidParams(parsed.error);
    if (parsed.data.id !== roundId) return apiError("invalid", "El id de la URL no coincide con el de la ronda", 400);
    const result = await upsertRound(session.db, parsed.data);
    return NextResponse.json(result satisfies UpsertRoundResponse);
  });
}
