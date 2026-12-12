"use client";

import type { CourseDetailDto, CourseSummaryDto, GetCourseResponse, ListCoursesResponse } from "@golps/contracts";

// Cliente de la API REST pública (la misma que usarán las apps nativas).

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal, headers: { accept: "application/json" } });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error?.message ?? `Error ${res.status}`);
  return body as T;
}

export async function fetchCourses(
  params: { lat?: number; lng?: number; q?: string },
  signal?: AbortSignal,
): Promise<CourseSummaryDto[]> {
  const sp = new URLSearchParams();
  if (params.lat != null && params.lng != null) {
    sp.set("lat", params.lat.toFixed(6));
    sp.set("lng", params.lng.toFixed(6));
  }
  if (params.q?.trim()) sp.set("q", params.q.trim());
  const { courses } = await getJson<ListCoursesResponse>(`/api/v1/courses?${sp}`, signal);
  return courses;
}

export async function fetchCourse(id: string, signal?: AbortSignal): Promise<CourseDetailDto> {
  const { course } = await getJson<GetCourseResponse>(`/api/v1/courses/${id}`, signal);
  return course;
}
