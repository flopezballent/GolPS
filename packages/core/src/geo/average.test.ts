import { describe, expect, it } from "vitest";
import { averageFixes } from "./average";
import { destinationPoint, haversineMeters } from "./distance";
import type { GeoFix } from "../types";

const truth = { lat: -37.3285, lng: -59.1367 };

function fixAround(bearing: number, dist: number, accuracyM: number, t: number): GeoFix {
  return { ...destinationPoint(truth, bearing, dist), accuracyM, timestamp: t };
}

describe("averageFixes", () => {
  it("devuelve null si no hay suficientes lecturas buenas", () => {
    expect(averageFixes([])).toBeNull();
    expect(averageFixes([fixAround(0, 1, 5, 0), fixAround(90, 1, 5, 1)])).toBeNull();
    expect(averageFixes([fixAround(0, 1, 50, 0), fixAround(90, 1, 60, 1), fixAround(180, 1, 80, 2)])).toBeNull();
  });

  it("promedia lecturas simétricas alrededor del punto real", () => {
    const fixes = [0, 90, 180, 270].map((b, i) => fixAround(b, 3, 5, i));
    const r = averageFixes(fixes)!;
    expect(haversineMeters(r, truth)).toBeLessThan(0.05);
    expect(r.samplesUsed).toBe(4);
  });

  it("descarta lecturas con mala precisión", () => {
    const fixes = [
      ...[0, 120, 240].map((b, i) => fixAround(b, 1, 4, i)),
      fixAround(45, 80, 65, 9), // precisión 65 m: fuera
    ];
    const r = averageFixes(fixes)!;
    expect(r.samplesUsed).toBe(3);
    expect(r.samplesTotal).toBe(4);
    expect(haversineMeters(r, truth)).toBeLessThan(0.5);
  });

  it("descarta outliers aunque informen buena precisión", () => {
    const fixes = [
      ...[0, 72, 144, 216, 288].map((b, i) => fixAround(b, 1, 5, i)),
      fixAround(0, 25, 5, 9), // salto de 25 m
    ];
    const r = averageFixes(fixes)!;
    expect(r.samplesUsed).toBe(5);
    expect(haversineMeters(r, truth)).toBeLessThan(0.5);
  });

  it("pondera más las lecturas más precisas", () => {
    const fixes = [fixAround(0, 4, 2, 0), fixAround(0, 4, 2, 1), fixAround(180, 4, 10, 2)];
    const r = averageFixes(fixes, { outlierFactor: 100 })!;
    // Debe quedar del lado norte (lecturas precisas).
    expect(r.lat).toBeGreaterThan(truth.lat);
  });

  it("informa una precisión estimada razonable", () => {
    const fixes = [0, 90, 180, 270, 45].map((b, i) => fixAround(b, 2, 6, i));
    const r = averageFixes(fixes)!;
    expect(r.accuracyM).toBeGreaterThan(0);
    expect(r.accuracyM).toBeLessThanOrEqual(6);
  });
});
