import { describe, expect, it } from "vitest";
import { destinationPoint } from "../geo/distance";
import { incompleteHoles, isHoleComplete, missingParts } from "./completeness";
import type { Hole } from "../types";

const c = { lat: -37.3746, lng: -59.1035 };
const green = Array.from({ length: 8 }, (_, i) => destinationPoint(c, i * 45, 12));
const full: Hole = { number: 1, par: 4, handicap: 5, tee: destinationPoint(c, 180, 300), green };

describe("completitud de hoyos", () => {
  it("detecta partes faltantes", () => {
    expect(missingParts(full)).toEqual([]);
    expect(missingParts({ tee: null, green })).toEqual(["tee"]);
    expect(missingParts({ tee: full.tee, green: null })).toEqual(["green"]);
    expect(missingParts({ tee: full.tee, green: green.slice(0, 2) })).toEqual(["green"]);
  });

  it("un hoyo con tee, green y par válido está completo", () => {
    expect(isHoleComplete(full)).toBe(true);
    expect(isHoleComplete({ ...full, par: 2 })).toBe(false);
    expect(isHoleComplete({ ...full, tee: null })).toBe(false);
  });

  it("lista los hoyos incompletos", () => {
    const holes = [full, { ...full, number: 2, green: null }, { ...full, number: 3 }];
    expect(incompleteHoles(holes)).toEqual([2]);
  });
});
