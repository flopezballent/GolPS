import { describe, expect, it } from "vitest";
import { destinationPoint } from "../geo/distance";
import { shotStartPoints } from "./shots";

const tee = { lat: -37.37, lng: -59.1 };
const at = (m: number) => destinationPoint(tee, 0, m);

describe("shotStartPoints", () => {
  it("la primera marca es el golpe 1 aunque esté a unos metros del tee cargado", () => {
    const shots = [at(35), at(250)];
    expect(shotStartPoints(tee, shots)).toEqual(shots);
    expect(shotStartPoints(tee, shots, 2)).toEqual(shots);
  });

  it("si se marcaron todos los golpes, no agrega el tee aunque la primera marca esté lejos", () => {
    const shots = [at(90), at(300)];
    expect(shotStartPoints(tee, shots, 2)).toEqual(shots);
  });

  it("agrega el tee si faltan marcas y la primera está lejos (se olvidó la salida)", () => {
    const shots = [at(230), at(330)];
    expect(shotStartPoints(tee, shots, 3)).toEqual([tee, ...shots]);
    expect(shotStartPoints(tee, shots)).toEqual([tee, ...shots]);
  });

  it("sin tee o sin marcas devuelve las marcas", () => {
    expect(shotStartPoints(null, [at(200)])).toEqual([at(200)]);
    expect(shotStartPoints(tee, [])).toEqual([]);
  });
});
