import { describe, expect, it } from "vitest";
import { fitRotated, holeBearing, metersPerPixel } from "./camera";
import { destinationPoint, haversineMeters } from "./distance";

const tee = { lat: -37.373, lng: -59.101 };
const noPad = { top: 0, right: 0, bottom: 0, left: 0 };
const R = 6_378_137;
const TILE = 512;

/** Posición en pantalla (px desde arriba-izquierda) de un punto, dada una cámara. */
function project(p: { lat: number; lng: number }, cam: ReturnType<typeof fitRotated>, vp: { width: number; height: number }) {
  const mpp = metersPerPixel(cam!.zoom, cam!.center.lat);
  const k = (Math.PI * R) / 180;
  const x = (p.lng - cam!.center.lng) * k * Math.cos((cam!.center.lat * Math.PI) / 180);
  const y = (p.lat - cam!.center.lat) * k;
  const θ = (cam!.bearing * Math.PI) / 180;
  const r = x * Math.cos(θ) - y * Math.sin(θ);
  const u = x * Math.sin(θ) + y * Math.cos(θ);
  return { px: vp.width / 2 + r / mpp, py: vp.height / 2 - u / mpp };
}

describe("holeBearing", () => {
  it("apunta del tee al green", () => {
    const green = destinationPoint(tee, 230, 320);
    expect(holeBearing(tee, green)).toBeCloseTo(230, 3);
    expect(holeBearing(null, green)).toBe(0);
  });
});

describe("metersPerPixel", () => {
  it("en el ecuador, zoom 0: circunferencia / 512", () => {
    expect(metersPerPixel(0, 0)).toBeCloseTo((2 * Math.PI * R) / TILE, 6);
    expect(metersPerPixel(1, 0)).toBeCloseTo(metersPerPixel(0, 0) / 2, 6);
  });
});

describe("fitRotated", () => {
  const vp = { width: 400, height: 800 };

  it("con el rumbo del hoyo, el tee queda abajo y el green arriba, centrados", () => {
    for (const b of [0, 45, 137, 230, 310]) {
      const green = destinationPoint(tee, b, 350);
      const cam = fitRotated([tee, green], holeBearing(tee, green), vp, noPad)!;
      const t = project(tee, cam, vp);
      const g = project(green, cam, vp);
      expect(Math.abs(t.px - vp.width / 2)).toBeLessThan(1); // misma vertical
      expect(Math.abs(g.px - vp.width / 2)).toBeLessThan(1);
      expect(t.py).toBeGreaterThan(g.py); // tee abajo
      expect(t.py).toBeCloseTo(vp.height, 0); // ocupa todo el alto
      expect(g.py).toBeCloseTo(0, 0);
    }
  });

  it("un hoyo en diagonal no queda más chico que uno recto (sin espacio vacío)", () => {
    const straight = fitRotated([tee, destinationPoint(tee, 0, 400)], 0, vp, noPad)!;
    const diag = fitRotated([tee, destinationPoint(tee, 45, 400)], 45, vp, noPad)!;
    expect(diag.zoom).toBeCloseTo(straight.zoom, 2);
  });

  it("respeta el padding: el contenido queda en el área libre", () => {
    const pad = { top: 120, right: 30, bottom: 200, left: 30 };
    const green = destinationPoint(tee, 90, 300);
    const cam = fitRotated([tee, green], 90, vp, pad)!;
    const t = project(tee, cam, vp);
    const g = project(green, cam, vp);
    expect(g.py).toBeCloseTo(pad.top, 0);
    expect(t.py).toBeCloseTo(vp.height - pad.bottom, 0);
  });

  it("limita el zoom y maneja un solo punto", () => {
    const cam = fitRotated([tee], 0, vp, noPad, { maxZoom: 18 })!;
    expect(cam.zoom).toBe(18);
    expect(haversineMeters(cam.center, tee)).toBeLessThan(0.01);
    expect(fitRotated([], 0, vp, noPad)).toBeNull();
  });
});
