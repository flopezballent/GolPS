import { NextResponse, type NextRequest } from "next/server";
import { ListCoursesQuerySchema, type ListCoursesResponse } from "@golps/contracts";
import { apiClient, handle, invalidParams } from "@/server/api";
import { listActiveCourses } from "@/server/services/player";

/** GET /api/v1/courses?lat=&lng=&q=&limit= — canchas activas por cercanía y/o nombre. */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const parsed = ListCoursesQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) return invalidParams(parsed.error);
    const courses = await listActiveCourses(await apiClient(request), parsed.data);
    return NextResponse.json({ courses } satisfies ListCoursesResponse);
  });
}
