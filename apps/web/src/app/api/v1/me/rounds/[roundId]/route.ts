import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import type { GetMyRoundResponse } from "@golps/contracts";
import { apiError, apiUser, handle, unauthorized } from "@/server/api";
import { deleteMyRound, getMyRound } from "@/server/services/rounds";

/** GET /api/v1/me/rounds/{roundId} — una ronda del usuario con sus hoyos. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/v1/me/rounds/[roundId]">) {
  return handle(async () => {
    const session = await apiUser(request);
    if (!session) return unauthorized();
    const { roundId } = await ctx.params;
    if (!z.uuid().safeParse(roundId).success) return apiError("invalid", "roundId inválido", 400);
    const round = await getMyRound(session.db, roundId);
    return NextResponse.json({ round } satisfies GetMyRoundResponse);
  });
}

/** DELETE /api/v1/me/rounds/{roundId} — elimina una ronda del usuario (idempotente). */
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/v1/me/rounds/[roundId]">) {
  return handle(async () => {
    const session = await apiUser(request);
    if (!session) return unauthorized();
    const { roundId } = await ctx.params;
    if (!z.uuid().safeParse(roundId).success) return apiError("invalid", "roundId inválido", 400);
    await deleteMyRound(session.db, roundId);
    return new NextResponse(null, { status: 204 });
  });
}
