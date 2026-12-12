import { HOLE_POINT_KINDS, type Hole, type HolePointKind } from "../types";

export function missingPoints(hole: Pick<Hole, "points">): HolePointKind[] {
  return HOLE_POINT_KINDS.filter((k) => hole.points[k] == null);
}

export function isHoleComplete(hole: Pick<Hole, "points" | "par">): boolean {
  return hole.par >= 3 && hole.par <= 6 && missingPoints(hole).length === 0;
}

/** Números de hoyo incompletos, para el indicador del panel. */
export function incompleteHoles(holes: ReadonlyArray<Hole>): number[] {
  return holes.filter((h) => !isHoleComplete(h)).map((h) => h.number);
}
