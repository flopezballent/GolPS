import { describe, expect, it } from "vitest";
import {
  addPutts,
  addStrokes,
  adjacentHole,
  allowedStartHoles,
  coursePar,
  createRound,
  finishRound,
  formatVsPar,
  getScore,
  goToHole,
  isHoleScored,
  markShot,
  MAX_STROKES,
  playOrder,
  shotsOf,
  totals,
  undoLastShot,
  type CourseSnapshot,
} from "./round";

const pars18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 5, 4, 4, 4, 3, 5, 4];
const course18: CourseSnapshot = {
  id: "c18",
  name: "Test 18",
  clubName: "Club",
  holesCount: 18,
  holes: pars18.map((par, i) => ({ number: i + 1, par, handicap: i + 1, tee: null, green: null })),
};
const course9: CourseSnapshot = { ...course18, id: "c9", holesCount: 9, holes: course18.holes.slice(0, 9) };

describe("playOrder", () => {
  it("sale del 1", () => {
    expect(playOrder(18, 1)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
    expect(playOrder(9, 1)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it("sale del 10: 10..18 y después 1..9", () => {
    expect(playOrder(18, 10)).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it("rechaza salidas inválidas", () => {
    expect(() => playOrder(9, 10)).toThrow();
    expect(() => playOrder(18, 0)).toThrow();
    expect(() => playOrder(0, 1)).toThrow();
  });
  it("se puede salir de cualquier hoyo de la cancha", () => {
    expect(allowedStartHoles(18)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
    expect(allowedStartHoles(9)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(() => createRound({ id: "r", course: course9, startHole: 10, now: 0 })).toThrow();
    expect(() => createRound({ id: "r", course: course9, startHole: 0, now: 0 })).toThrow();
  });
  it("sale de un hoyo cualquiera y da la vuelta completa", () => {
    const r = createRound({ id: "r", course: course18, startHole: 7, now: 0 });
    expect(r.currentHole).toBe(7);
    expect(r.holeOrder).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 1, 2, 3, 4, 5, 6]);
    expect(playOrder(9, 4)).toEqual([4, 5, 6, 7, 8, 9, 1, 2, 3]);
  });
});

describe("ronda", () => {
  const r0 = createRound({ id: "r1", course: course18, startHole: 10, now: 1000 });

  it("se crea en el hoyo de salida y sin golpes", () => {
    expect(r0.currentHole).toBe(10);
    expect(r0.status).toBe("in_progress");
    expect(totals(r0)).toEqual({ strokes: 0, putts: 0, parPlayed: 0, vsPar: 0, holesPlayed: 0 });
  });

  it("navega según el orden de juego", () => {
    expect(adjacentHole(r0, 10, -1)).toBeNull();
    expect(adjacentHole(r0, 18, 1)).toBe(1);
    expect(adjacentHole(r0, 9, 1)).toBeNull();
    expect(goToHole(r0, 3, 2000).currentHole).toBe(3);
    expect(goToHole(r0, 99, 2000)).toBe(r0);
  });

  it("cuenta golpes y no baja de 0 ni pasa el máximo", () => {
    let r = addStrokes(r0, 10, 1, 2000);
    r = addStrokes(r, 10, 1, 2001);
    expect(getScore(r, 10).strokes).toBe(2);
    expect(isHoleScored(r, 10)).toBe(true);
    r = addStrokes(r, 10, -5, 2002);
    expect(getScore(r, 10).strokes).toBe(0);
    expect(isHoleScored(r, 10)).toBe(false);
    r = addStrokes(r, 10, 100, 2003);
    expect(getScore(r, 10).strokes).toBe(MAX_STROKES);
  });

  it("guarda el par del hoyo al momento de jugar", () => {
    const r = addStrokes(r0, 12, 1, 2000);
    expect(getScore(r, 12).par).toBe(5);
  });

  it("los putts suman al score: 2 tiros + 2 putts = 4 golpes", () => {
    let r = addStrokes(r0, 10, 2, 2000);
    r = addPutts(r, 10, 1, 2001);
    r = addPutts(r, 10, 1, 2002);
    expect(getScore(r, 10)).toMatchObject({ strokes: 4, putts: 2 });
  });

  it("restar un putt también resta el golpe", () => {
    let r = addStrokes(r0, 10, 2, 2000);
    r = addPutts(r, 10, 2, 2001);
    r = addPutts(r, 10, -1, 2002);
    expect(getScore(r, 10)).toMatchObject({ strokes: 3, putts: 1 });
    r = addPutts(r, 10, -5, 2003); // no baja de 0 putts ni resta golpes de más
    expect(getScore(r, 10)).toMatchObject({ strokes: 2, putts: 0 });
  });

  it("putts nunca superan a los golpes", () => {
    let r = addStrokes(r0, 10, 4, 2000);
    r = addPutts(r, 10, 2, 2001);
    expect(getScore(r, 10)).toMatchObject({ strokes: 6, putts: 2 });
    r = addStrokes(r, 10, -5, 2002); // bajan golpes a 1 → putts se ajustan
    expect(getScore(r, 10)).toMatchObject({ strokes: 1, putts: 1 });
  });

  it("los golpes no pasan el máximo aunque sigan sumando putts", () => {
    let r = addStrokes(r0, 10, MAX_STROKES - 1, 2000);
    r = addPutts(r, 10, 3, 2001);
    const s = getScore(r, 10);
    expect(s.strokes).toBe(MAX_STROKES);
    expect(s.putts).toBeLessThanOrEqual(s.strokes);
  });

  it("no muta la ronda original", () => {
    const r = addStrokes(r0, 10, 1, 2000);
    expect(r0.scores).toEqual({});
    expect(r.updatedAt).toBe(2000);
  });

  it("totales y vs par solo con hoyos jugados", () => {
    let r = r0;
    r = addStrokes(r, 10, 3, 1);
    r = addPutts(r, 10, 2, 1); // 3 + 2 = 5, par 4 → +1
    r = addStrokes(r, 11, 3, 1); // par 3 → E
    r = addStrokes(r, 12, 4, 1); // par 5 → −1
    expect(totals(r)).toEqual({ strokes: 12, putts: 2, parPlayed: 12, vsPar: 0, holesPlayed: 3 });
    expect(totals(r, [10]).vsPar).toBe(1);
  });

  it("par de la cancha", () => {
    expect(coursePar(r0)).toBe(72);
    expect(coursePar(r0, [1, 2, 3, 4, 5, 6, 7, 8, 9])).toBe(36);
  });

  it("terminar la ronda", () => {
    const r = finishRound(r0, 5000);
    expect(r.status).toBe("finished");
    expect(r.finishedAt).toBe(5000);
  });
});

describe("formatVsPar", () => {
  it("formatea", () => {
    expect(formatVsPar(0)).toBe("E");
    expect(formatVsPar(3)).toBe("+3");
    expect(formatVsPar(-2)).toBe("−2");
  });
});

describe("marcar golpes", () => {
  const p = (lat: number) => ({ lat, lng: -59.13, accuracyM: 4 });
  const r0 = createRound({ id: "s1", course: course18, now: 0 });

  it("marcar suma un golpe y guarda la posición", () => {
    const r = markShot(markShot(r0, 1, p(-37.1), 10), 1, p(-37.2), 20);
    expect(getScore(r, 1).strokes).toBe(2);
    expect(shotsOf(r, 1).map((m) => m.lat)).toEqual([-37.1, -37.2]);
    expect(shotsOf(r, 1)[1]!.at).toBe(20);
    expect(shotsOf(r, 2)).toEqual([]);
  });

  it("los golpes con + no agregan marcas", () => {
    const r = addStrokes(markShot(r0, 1, p(-37.1), 10), 1, 1, 20);
    expect(getScore(r, 1).strokes).toBe(2);
    expect(shotsOf(r, 1)).toHaveLength(1);
  });

  it("deshacer quita la marca y el golpe", () => {
    const r = undoLastShot(markShot(markShot(r0, 1, p(-37.1), 10), 1, p(-37.2), 20), 1, 30);
    expect(getScore(r, 1).strokes).toBe(1);
    expect(shotsOf(r, 1)).toHaveLength(1);
    expect(undoLastShot(r0, 1, 40)).toBe(r0);
  });

  it("nunca hay más marcas que golpes − putts", () => {
    let r = markShot(markShot(markShot(r0, 1, p(-37.1), 1), 1, p(-37.2), 2), 1, p(-37.3), 3);
    r = addPutts(r, 1, 2, 4); // 5 golpes, 2 putts: las 3 marcas siguen
    expect(shotsOf(r, 1)).toHaveLength(3);
    r = addStrokes(r, 1, -1, 5); // 4 golpes, 2 putts → máximo 2 marcas
    expect(shotsOf(r, 1).map((m) => m.lat)).toEqual([-37.1, -37.2]);
    r = addStrokes(r, 1, -10, 6);
    expect(shotsOf(r, 1)).toEqual([]);
  });

  it("respeta el máximo de golpes", () => {
    const full = addStrokes(r0, 1, MAX_STROKES, 1);
    expect(markShot(full, 1, p(-37.1), 2)).toBe(full);
  });
});

