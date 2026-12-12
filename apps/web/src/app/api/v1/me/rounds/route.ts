import { NextResponse, type NextRequest } from "next/server";
import { ListMyRoundsQuerySchema, type ListMyRoundsResponse } from "@golps/contracts";
import { apiUser, handle, invalidParams, unauthorized } from "@/server/api";
import { listMyRounds } from "@/server/services/rounds";

/** GET /api/v1/me/rounds?courseId=&limit= — historial del usuario. */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const session = await apiUser(request);
    if (!session) return unauthorized();
    const parsed = ListMyRoundsQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) return invalidParams(parsed.error);
    const rounds = await listMyRounds(session.db, parsed.data);
    return NextResponse.json({ rounds } satisfies ListMyRoundsResponse);
  });
}
