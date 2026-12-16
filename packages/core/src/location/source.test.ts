import { describe, expect, it } from "vitest";
import { gpsNotice } from "./source";

const fix = (accuracyM: number, timestamp: number) => ({ lat: -37.3, lng: -59.1, accuracyM, timestamp });

describe("gpsNotice", () => {
  it("sin lectura o con buena precisión no avisa", () => {
    expect(gpsNotice(null, 100_000, 0)).toBeNull();
    expect(gpsNotice(fix(6, 99_000), 100_000, 0)).toBeNull();
    expect(gpsNotice(fix(20, 99_000), 100_000, 0)).toBeNull();
  });
  it("al arrancar e impreciso: esperar unos segundos", () => {
    expect(gpsNotice(fix(48.6, 9_000), 10_000, 0)).toEqual({ kind: "warming", accuracyM: 49 });
  });
  it("impreciso pasado el arranque: GPS débil", () => {
    expect(gpsNotice(fix(35, 99_000), 100_000, 0)).toEqual({ kind: "weak", accuracyM: 35 });
  });
  it("sin lecturas nuevas: actualizando, aunque la última fuera precisa", () => {
    expect(gpsNotice(fix(5, 30_000), 100_000, 0)).toEqual({ kind: "stale" });
  });
});
