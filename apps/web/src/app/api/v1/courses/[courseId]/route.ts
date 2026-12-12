import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import type { GetCourseResponse } from "@golps/contracts";
import { apiClient, apiError, handle } from "@/server/api";
import { getCourseForPlay } from "@/server/services/player";

/** GET /api/v1/courses/{courseId} — cancha con hoyos y puntos. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/v1/courses/[courseId]">) {
  return handle(async () => {
    const { courseId } = await ctx.params;
    if (!z.uuid().safeParse(courseId).success) return apiError("invalid", "courseId inválido", 400);
    const course = await getCourseForPlay(await apiClient(request), courseId);
    return NextResponse.json({ course } satisfies GetCourseResponse);
  });
}
