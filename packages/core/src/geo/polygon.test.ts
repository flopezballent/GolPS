import { describe, expect, it } from "vitest";
import { destinationPoint, haversineMeters } from "./distance";
import {
  edgeMidpoints,
  farthestPointOnRing,
  greenDistances,
  insertVertex,
  nearestPointOnRing,
  pointInPolygon,
  polygonAreaM2,
  polygonCentroid,
  ringProblem,
} from "./polygon";

const c0 = { lat: -37.3746, lng: -59.1035 };
const at = (bearing: number, m: number) => destinationPoint(c0, bearing, m);
/** Rectángulo de 30 m (N-S) × 20 m (E-O) centrado en c0. */
const rect = [
  destinationPoint(at(0, 15), 270, 10),
  destinationPoint(at(0, 15), 90, 10),
  destinationPoint(at(180, 15), 90, 10),
  destinationPoint(at(180, 15), 270, 10),
];
/** Círculo aproximado (32 lados) de 15 m de radio. */
const circle = Array.from({ length: 32 }, (_, i) => at((i * 360) / 32, 15));

describe("área y centroide", () => {
  it("rectángulo de 30×20 m", () => {
    expect(polygonAreaM2(rect)).toBeCloseTo(600, -1);
    expect(haversineMeters(polygonCentroid(rect)!, c0)).toBeLessThan(0.05);
  });
  it("círculo de radio 15 m ≈ π·15²", () => {
    expect(polygonAreaM2(circle)).toBeGreaterThan(690);
    expect(polygonAreaM2(circle)).toBeLessThan(707);
    expect(haversineMeters(polygonCentroid(circle)!, c0)).toBeLessThan(0.05);
  });
  it("el centroide de una L no es el promedio de vértices", () => {
    const L = [at(0, 0), destinationPoint(c0, 90, 40), destinationPoint(destinationPoint(c0, 90, 40), 0, 10), destinationPoint(destinationPoint(c0, 90, 10), 0, 10), destinationPoint(destinationPoint(c0, 90, 10), 0, 40), at(0, 40)];
    const cen = polygonCentroid(L)!;
    const avg = { lat: L.reduce((s, p) => s + p.lat, 0) / L.length, lng: L.reduce((s, p) => s + p.lng, 0) / L.length };
    expect(haversineMeters(cen, avg)).toBeGreaterThan(1);
  });
});

describe("pointInPolygon", () => {
  it("dentro / fuera", () => {
    expect(pointInPolygon(c0, rect)).toBe(true);
    expect(pointInPolygon(at(0, 14), rect)).toBe(true);
    expect(pointInPolygon(at(0, 16), rect)).toBe(false);
    expect(pointInPolygon(at(90, 11), rect)).toBe(false);
  });
});

describe("más cercano / más lejano", () => {
  it("desde el sur: el más cercano es el lado sur, a 100 − 15 m", () => {
    const player = at(180, 100);
    const near = nearestPointOnRing(player, rect)!;
    expect(near.distanceM).toBeCloseTo(85, 0);
    const far = farthestPointOnRing(player, rect)!;
    // esquina norte: hipotenusa de (115, 10)
    expect(far.distanceM).toBeCloseTo(Math.hypot(115, 10), 0);
  });
  it("el más cercano puede estar en medio de un lado (no en un vértice)", () => {
    const player = at(90, 50);
    const near = nearestPointOnRing(player, rect)!;
    expect(near.distanceM).toBeCloseTo(40, 0);
  });
});

describe("greenDistances (línea de juego, como Garmin)", () => {
  it("de afuera: entrada y fondo sobre la línea al centro (círculo de 15 m a 140 m)", () => {
    const d = greenDistances(at(200, 140), circle)!;
    expect(d.method).toBe("line");
    expect(d.onGreen).toBe(false);
    expect(d.front.distanceM).toBeCloseTo(125, 0);
    expect(d.center.distanceM).toBeCloseTo(140, 0);
    expect(d.back.distanceM).toBeCloseTo(155, 0);
  });

  it("rectángulo desde el sur: 85 / 100 / 115 (sobre la línea, no la esquina más lejana)", () => {
    const d = greenDistances(at(180, 100), rect)!;
    expect(d.front.distanceM).toBeCloseTo(85, 0);
    expect(d.center.distanceM).toBeCloseTo(100, 0);
    expect(d.back.distanceM).toBeCloseTo(115, 0); // la esquina más lejana estaría a 115,4
    expect(d.back.distanceM).toBeLessThan(Math.hypot(115, 10) - 0.2);
  });

  it("green alargado visto de costado: entrada/fondo cortos (cruza por lo ancho)", () => {
    // rect: 30 m N-S × 20 m E-O; desde el este, la línea cruza los 20 m de ancho
    const d = greenDistances(at(90, 60), rect)!;
    expect(d.back.distanceM - d.front.distanceM).toBeCloseTo(20, 0);
  });

  it("los puntos de entrada y fondo están alineados con el jugador y el centro", () => {
    const player = at(230, 120);
    const d = greenDistances(player, circle)!;
    const sum = haversineMeters(player, d.front.point) + haversineMeters(d.front.point, d.center.point);
    expect(sum).toBeCloseTo(d.center.distanceM, 1);
  });

  it("sobre el green: entrada = 0 y fondo donde sale la línea", () => {
    const d = greenDistances(at(180, 5), circle)!; // 5 m al sur del centro
    expect(d.onGreen).toBe(true);
    expect(d.front.distanceM).toBe(0);
    expect(d.center.distanceM).toBeCloseTo(5, 1);
    expect(d.back.distanceM).toBeCloseTo(20, 0); // 5 + 15
  });

  it("respaldo cuando la línea no sirve (parado justo en el centro)", () => {
    const d = greenDistances(c0, circle)!;
    expect(d.method).toBe("fallback");
    expect(d.front.distanceM).toBe(0);
    expect(d.back.distanceM).toBeCloseTo(15, 0);
  });

  it("null con menos de 3 vértices", () => {
    expect(greenDistances(c0, rect.slice(0, 2))).toBeNull();
  });
});

describe("ringProblem", () => {
  it("válido", () => expect(ringProblem(rect)).toBeNull());
  it("muy pocos puntos", () => expect(ringProblem(rect.slice(0, 2))).toBe("too_few_points"));
  it("bordes cruzados (moño)", () => expect(ringProblem([rect[0]!, rect[2]!, rect[1]!, rect[3]!])).toBe("self_intersecting"));
  it("muy chico", () => expect(ringProblem([at(0, 1), at(120, 1), at(240, 1)])).toBe("too_small"));
  it("muy grande", () => expect(ringProblem(Array.from({ length: 16 }, (_, i) => at(i * 22.5, 40)))).toBe("too_large"));
  it("muy largo: un vértice perdido lejos (sin cruzar el contorno)", () =>
    // entre la esquina SE y la SO, hacia el sur: el anillo no se cruza pero mide 150+ m
    expect(ringProblem([rect[0]!, rect[1]!, rect[2]!, at(180, 150), rect[3]!])).toBe("too_long"));
});

describe("edición", () => {
  it("puntos medios e inserción", () => {
    expect(edgeMidpoints(rect)).toHaveLength(4);
    const out = insertVertex(rect, 1, edgeMidpoints(rect)[1]!);
    expect(out).toHaveLength(5);
    expect(out[2]).toEqual(edgeMidpoints(rect)[1]);
    expect(polygonAreaM2(out)).toBeCloseTo(polygonAreaM2(rect), 1);
  });
});
