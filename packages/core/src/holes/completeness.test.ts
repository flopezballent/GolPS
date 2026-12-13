import { describe, expect, it } from "vitest";
import { destinationPoint } from "../geo/distance";
import { incompleteHoles, isHoleComplete, missingParts, teeFor } from "./completeness";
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

describe("teeFor", () => {
  const tee = { lat: 1, lng: 1 };
  const blue = { lat: 2, lng: 2 };
  it("usa la salida del color elegido", () => {
    expect(teeFor({ tee, tees: { white: tee, blue } }, "blue")).toEqual(blue);
  });
  it("si el hoyo no tiene ese color, usa la salida principal", () => {
    expect(teeFor({ tee, tees: { white: tee } }, "red")).toEqual(tee);
    expect(teeFor({ tee }, "black")).toEqual(tee);
    expect(teeFor({ tee, tees: { blue } }, null)).toEqual(tee);
    expect(teeFor({ tee: null }, "white")).toBeNull();
  });
});
