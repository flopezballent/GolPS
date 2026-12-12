import type { Hole, HolePointKind, LatLng } from "@golps/core";

export interface PointMeta {
  source?: "map" | "gps" | "seed";
  accuracy_m?: number;
  updated_at?: string;
}

export interface HoleDetail extends Hole {
  id: string;
  courseId: string;
  isComplete: boolean;
  pointsMeta: Partial<Record<HolePointKind, PointMeta>>;
}

export interface CourseSummary {
  id: string;
  clubId: string;
  clubName: string | null;
  name: string;
  holesCount: 9 | 18;
  city: string | null;
  address: string | null;
  isActive: boolean;
  location: LatLng | null;
  completeHoles: number;
}

export interface CourseDetail extends CourseSummary {
  holes: HoleDetail[];
}

export interface ClubWithCourses {
  id: string;
  name: string;
  city: string | null;
  courses: CourseSummary[];
}
