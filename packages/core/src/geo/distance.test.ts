import { describe, expect, it } from "vitest";
import {
  bearingDegrees,
  destinationPoint,
  distanceIn,
  EARTH_RADIUS_M,
  haversineMeters,
  isValidLatLng,
  metersTo,
} from "./distance";

const tandil = { lat: -37.3285, lng: -59.1367 };

describe("haversineMeters", () => {
  it("es 0 para el mismo punto", () => {
    expect(haversineMeters(tandil, tandil)).toBe(0);
  });

  it("un grado de latitud ≈ 2πR/360", () => {
    const d = haversineMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    expect(d).toBeCloseTo((2 * Math.PI * EARTH_RADIUS_M) / 360, 3);
  });

  it("coincide con un caso de referencia (Big Ben → Estatua de la Libertad ≈ 5574.8 km)", () => {
    const d = haversineMeters({ lat: 51.5007, lng: -0.1246 }, { lat: 40.6892, lng: -74.0445 });
    expect(d / 1000).toBeCloseTo(5574.8, 0);
  });

  it("es simétrica", () => {
    const b = { lat: -37.33, lng: -59.14 };
    expect(haversineMeters(tandil, b)).toBeCloseTo(haversineMeters(b, tandil), 9);
  });

  it("a escala de hoyo coincide con la aproximación equirectangular (< 0.1 %)", () => {
    const b = { lat: tandil.lat + 0.003, lng: tandil.lng + 0.002 };
    const x = ((b.lng - tandil.lng) * Math.PI) / 180 * Math.cos((((tandil.lat + b.lat) / 2) * Math.PI) / 180);
    const y = ((b.lat - tandil.lat) * Math.PI) / 180;
    const approx = Math.sqrt(x * x + y * y) * EARTH_RADIUS_M;
    expect(Math.abs(haversineMeters(tandil, b) - approx) / approx).toBeLessThan(0.001);
  });
});

describe("destinationPoint / bearingDegrees", () => {
  it("ida y vuelta: el punto destino está a la distancia y rumbo pedidos", () => {
    for (const bearing of [0, 45, 90, 180, 270, 333]) {
      const p = destinationPoint(tandil, bearing, 365.76); // 400 yd
      expect(haversineMeters(tandil, p)).toBeCloseTo(365.76, 3);
      const back = bearingDegrees(tandil, p);
      const diff = Math.abs(((back - bearing + 540) % 360) - 180);
      expect(diff).toBeLessThan(0.01);
    }
  });

  it("norte es 0° y este es 90°", () => {
    expect(bearingDegrees({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(0, 6);
    expect(bearingDegrees({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(90, 6);
  });
});

describe("unidades", () => {
  it("convierte metros a yardas", () => {
    expect(metersTo(91.44, "yd")).toBeCloseTo(100, 9);
    expect(metersTo(100, "m")).toBe(100);
  });

  it("distanceIn redondea a entero en la unidad elegida", () => {
    const p = destinationPoint(tandil, 10, 137.16); // 150 yd exactas
    expect(distanceIn(tandil, p, "yd")).toBe(150);
    expect(distanceIn(tandil, p, "m")).toBe(137);
  });
});

describe("isValidLatLng", () => {
  it("valida rangos y tipos", () => {
    expect(isValidLatLng(tandil)).toBe(true);
    expect(isValidLatLng({ lat: 91, lng: 0 })).toBe(false);
    expect(isValidLatLng({ lat: 0, lng: -181 })).toBe(false);
    expect(isValidLatLng({ lat: NaN, lng: 0 })).toBe(false);
    expect(isValidLatLng({ lat: "1", lng: 0 })).toBe(false);
    expect(isValidLatLng(null)).toBe(false);
  });
});
