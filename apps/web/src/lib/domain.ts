import type { CourseFeature, Hole, LatLng } from "@golps/core";

export interface PointMeta {
  /** "approx": green generado automáticamente al migrar desde los 3 puntos. */
  source?: "map" | "gps" | "seed" | "approx";
  accuracy_m?: number;
  updated_at?: string;
}

export interface HoleDetail extends Hole {
  id: string;
  courseId: string;
  isComplete: boolean;
  teeMeta: PointMeta | null;
  greenMeta: PointMeta | null;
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
  /** Capa de elementos de la cancha (fuera de límite, bunkers, agua…). */
  features: CourseFeature[];
}

export interface ClubWithCourses {
  id: string;
  name: string;
  city: string | null;
  courses: CourseSummary[];
}
