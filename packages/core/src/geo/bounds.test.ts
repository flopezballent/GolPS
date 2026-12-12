import { describe, expect, it } from "vitest";
import { boundsOf, centerOf } from "./bounds";

describe("boundsOf / centerOf", () => {
  it("null sin puntos", () => {
    expect(boundsOf([])).toBeNull();
    expect(centerOf([null, undefined])).toBeNull();
  });
  it("calcula la caja y el centro ignorando nulos", () => {
    const b = boundsOf([{ lat: -37.3, lng: -59.2 }, null, { lat: -37.4, lng: -59.1 }])!;
    expect(b.sw).toEqual({ lat: -37.4, lng: -59.2 });
    expect(b.ne).toEqual({ lat: -37.3, lng: -59.1 });
    const c = centerOf([{ lat: -37.3, lng: -59.2 }, { lat: -37.4, lng: -59.1 }])!;
    expect(c.lat).toBeCloseTo(-37.35, 9);
    expect(c.lng).toBeCloseTo(-59.15, 9);
  });
});
