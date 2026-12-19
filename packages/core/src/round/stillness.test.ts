import { describe, expect, it } from "vitest";
import { destinationPoint } from "../geo/distance";
import { STILLNESS_INITIAL, stillnessReset, stillnessStep, type StillnessEvent, type StillnessState } from "./stillness";

const origin = { lat: -37.3285, lng: -59.1367 };
/** Punto a `m` metros al norte del origen. */
const north = (m: number) => destinationPoint(origin, 0, m);

/** Alimenta lecturas cada segundo; devuelve los eventos y el estado final. */
function feed(points: { lat: number; lng: number }[], { state = STILLNESS_INITIAL, t0 = 0, accuracyM = 5 } = {}) {
  let s: StillnessState = state;
  const events: (StillnessEvent & { t: number })[] = [];
  points.forEach((p, i) => {
    const t = t0 + i * 1000;
    const r = stillnessStep(s, { ...p, accuracyM, timestamp: t });
    s = r.state;
    if (r.event) events.push({ ...r.event, t });
  });
  return { state: s, events };
}

const walk = (from: number, to: number) => Array.from({ length: Math.abs(to - from) / 1.2 + 1 }, (_, i) => north(from + i * 1.2 * Math.sign(to - from)));
const standAt = (m: number, seconds: number) => Array.from({ length: seconds }, (_, i) => north(m + (i % 2 ? 1.5 : -1.5)));

describe("stillnessStep", () => {
  it("parado desde el principio (en el tee): no avisa", () => {
    expect(feed(standAt(0, 60)).events).toEqual([]);
  });

  it("camina y se detiene 10 s: avisa una sola vez, donde se detuvo", () => {
    const { events } = feed([...walk(0, 150), ...standAt(150, 40)]);
    const stops = events.filter((e) => e.kind === "stopped");
    expect(events[0]!.kind).toBe("moved");
    expect(stops).toHaveLength(1);
    const at = (stops[0] as { at: { lat: number } }).at;
    expect(Math.abs(at.lat - north(150).lat)).toBeLessThan(0.00005);
  });

  it("una pausa corta (5 s) no avisa", () => {
    const { events } = feed([...walk(0, 60), ...standAt(60, 5), ...walk(60, 120)]);
    expect(events.filter((e) => e.kind === "stopped")).toEqual([]);
  });

  it("caminar despacio no es estar quieto", () => {
    const slow = Array.from({ length: 60 }, (_, i) => north(30 + i * 0.9));
    const { events } = feed([...walk(0, 30), ...slow]);
    expect(events.filter((e) => e.kind === "stopped")).toEqual([]);
  });

  it("después de una parada, vuelve a avisar solo si camina de nuevo", () => {
    const { events } = feed([...walk(0, 100), ...standAt(100, 15), ...walk(100, 102), ...standAt(102, 30), ...walk(102, 200), ...standAt(200, 15)]);
    expect(events.map((e) => e.kind)).toEqual(["moved", "stopped", "moved", "stopped"]);
  });

  it("lecturas imprecisas no cuentan", () => {
    const { events } = feed([...walk(0, 100), ...standAt(100, 30)], { accuracyM: 40 });
    expect(events).toEqual([]);
  });

  it("al marcar un golpe a mano, la próxima parada cuenta desde ahí", () => {
    const state = stillnessReset(north(100));
    const { events } = feed(standAt(100, 30), { state });
    expect(events).toEqual([]);
  });
});
