"use client";

import type { GetMyRoundResponse, ListMyRoundsResponse, RoundSummaryDto } from "@golps/contracts";
import { roundFromUpload, type CourseSnapshot, type Round } from "@golps/core";
import { fetchCourse } from "./api";
import { getPlayerSession } from "./session";
import { markSynced } from "./sync";
import { saveRound } from "./store";

/** Historial del usuario logueado (null si no hay sesión o no hay señal). */
export async function fetchMyRounds(courseId?: string): Promise<RoundSummaryDto[] | null> {
  try {
    const sp = new URLSearchParams({ limit: "100", ...(courseId ? { courseId } : {}) });
    const res = await fetch(`/api/v1/me/rounds?${sp}`);
    if (!res.ok) return null;
    return ((await res.json()) as ListMyRoundsResponse).rounds;
  } catch {
    return null;
  }
}

/**
 * Baja una ronda de la cuenta y la guarda en el dispositivo (p. ej. jugada en otro teléfono).
 * Si la cancha ya no está disponible, arma una cancha mínima con los pares de la ronda.
 */
export async function downloadRound(id: string): Promise<Round | null> {
  try {
    const res = await fetch(`/api/v1/me/rounds/${id}`);
    if (!res.ok) return null;
    const { round: u } = (await res.json()) as GetMyRoundResponse;
    let course: CourseSnapshot;
    try {
      const c = await fetchCourse(u.course_id);
      course = { id: c.id, name: c.name, clubName: c.clubName, holesCount: c.holesCount, holes: c.holes };
    } catch {
      const maxHole = Math.max(9, ...u.holes.map((h) => h.hole_number));
      const holesCount = maxHole > 9 ? 18 : 9;
      course = {
        id: u.course_id,
        name: u.course_name,
        clubName: null,
        holesCount,
        holes: Array.from({ length: holesCount }, (_, i) => ({
          number: i + 1,
          par: u.holes.find((h) => h.hole_number === i + 1)?.par ?? 4,
          handicap: null,
          tee: null,
          green: null,
        })),
      };
    }
    const session = await getPlayerSession();
    const round = { ...roundFromUpload(u, course), ...(session ? { userId: session.userId } : {}) };
    await saveRound(round);
    await markSynced(round.id, round.updatedAt);
    return round;
  } catch {
    return null;
  }
}
