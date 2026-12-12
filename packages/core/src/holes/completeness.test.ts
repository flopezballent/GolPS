import { describe, expect, it } from "vitest";
import { incompleteHoles, isHoleComplete, missingPoints } from "./completeness";
import type { Hole } from "../types";

const p = { lat: -37.3, lng: -59.1 };
const full: Hole = { number: 1, par: 4, handicap: 5, points: { tee: p, green_front: p, green_center: p, green_back: p } };

describe("completitud de hoyos", () => {
  it("detecta puntos faltantes", () => {
    expect(missingPoints(full)).toEqual([]);
    expect(missingPoints({ points: { tee: p, green_center: null } })).toEqual(["green_front", "green_center", "green_back"]);
  });

  it("un hoyo con todos los puntos y par válido está completo", () => {
    expect(isHoleComplete(full)).toBe(true);
    expect(isHoleComplete({ ...full, par: 2 })).toBe(false);
    expect(isHoleComplete({ ...full, points: { ...full.points, tee: null } })).toBe(false);
  });

  it("lista los hoyos incompletos", () => {
    const holes = [full, { ...full, number: 2, points: {} }, { ...full, number: 3 }];
    expect(incompleteHoles(holes)).toEqual([2]);
  });
});
