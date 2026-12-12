import { ringProblem } from "../geo/polygon";
import type { Hole, HolePart } from "../types";

/** Partes que le faltan (o están mal) para que el hoyo sea jugable con distancias. */
export function missingParts(hole: Pick<Hole, "tee" | "green">): HolePart[] {
  const out: HolePart[] = [];
  if (!hole.tee) out.push("tee");
  if (!hole.green || ringProblem(hole.green) === "too_few_points") out.push("green");
  return out;
}

export function isHoleComplete(hole: Pick<Hole, "tee" | "green" | "par">): boolean {
  return hole.par >= 3 && hole.par <= 6 && missingParts(hole).length === 0;
}

/** Números de hoyo incompletos, para el indicador del panel. */
export function incompleteHoles(holes: ReadonlyArray<Hole>): number[] {
  return holes.filter((h) => !isHoleComplete(h)).map((h) => h.number);
}
