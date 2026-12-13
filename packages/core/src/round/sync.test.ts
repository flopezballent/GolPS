import { describe, expect, it } from "vitest";
import { addPutts, addStrokes, createRound, finishRound, goToHole, markShot, shotsOf, totals, type CourseSnapshot } from "./round";
import { roundFromUpload, roundStats, roundToUpload } from "./sync";

const course: CourseSnapshot = {
  id: "c",
  name: "Cancha",
  clubName: null,
  holesCount: 18,
  holes: Array.from({ length: 18 }, (_, i) => ({ number: i + 1, par: 4, handicap: i + 1, tee: null, green: null })),
};

describe("ida y vuelta con la API", () => {
  it("roundToUpload → roundFromUpload conserva golpes, putts, estado y orden de juego", () => {
    let r = createRound({ id: "r1", course, startHole: 10, tee: "blue", now: Date.parse("2026-12-12T13:00:00Z") });
    r = addStrokes(r, 10, 3, Date.parse("2026-12-12T13:05:00Z"));
    r = addPutts(r, 10, 2, Date.parse("2026-12-12T13:06:00Z"));
    r = goToHole(r, 11, Date.parse("2026-12-12T13:07:00Z"));
    r = finishRound(r, Date.parse("2026-12-12T13:30:00Z"));

    const u = roundToUpload(r);
    expect(u.holes).toEqual([{ hole_number: 10, par: 4, strokes: 5, putts: 2 }]);
    expect(u.updated_at).toBe("2026-12-12T13:30:00.000Z");

    expect(u.tee).toBe("blue");
    const back = roundFromUpload(u, course);
    expect(back.tee).toBe("blue");
    expect(back.holeOrder[0]).toBe(10);
    expect(back.currentHole).toBe(11);
    expect(back.status).toBe("finished");
    expect(totals(back)).toEqual(totals(r));
  });

  it("sube y recupera los golpes marcados", () => {
    let r = createRound({ id: "r3", course, now: 0 });
    r = markShot(r, 1, { lat: -37.1, lng: -59.1, accuracyM: 4 }, Date.parse("2026-12-12T13:01:00Z"));
    r = markShot(r, 1, { lat: -37.2, lng: -59.2, accuracyM: null }, Date.parse("2026-12-12T13:04:00Z"));
    r = addPutts(r, 1, 2, Date.parse("2026-12-12T13:08:00Z"));
    r = addStrokes(r, 2, 4, Date.parse("2026-12-12T13:20:00Z"));

    const u = roundToUpload(r);
    expect(u.holes[0]!.shots).toEqual([
      { lat: -37.1, lng: -59.1, accuracy_m: 4, taken_at: "2026-12-12T13:01:00.000Z" },
      { lat: -37.2, lng: -59.2, accuracy_m: null, taken_at: "2026-12-12T13:04:00.000Z" },
    ]);
    expect(u.holes[1]).not.toHaveProperty("shots");

    const back = roundFromUpload(u, course);
    expect(shotsOf(back, 1)).toEqual(shotsOf(r, 1));
    expect(shotsOf(back, 2)).toEqual([]);
  });

  it("no sube hoyos sin golpes", () => {
    let r = createRound({ id: "r2", course, now: 0 });
    r = addStrokes(r, 1, 1, 1);
    r = addStrokes(r, 1, -1, 2);
    expect(roundToUpload(r).holes).toEqual([]);
  });
});

describe("roundStats", () => {
  const r = (holesPlayed: number, strokes: number, putts: number, parPlayed: number) => ({ holesPlayed, strokes, putts, parPlayed, status: "finished" as const });

  it("sin rondas: todo null", () => {
    expect(roundStats([])).toEqual({ rounds: 0, full18: 0, avgScore18: null, best18: null, avgVsPar: null, avgPuttsPerHole: null });
  });

  it("promedios, mejor ronda y putts por hoyo", () => {
    const s = roundStats([r(18, 90, 36, 72), r(18, 84, 32, 72), r(9, 45, 18, 36), r(3, 14, 5, 12), r(0, 0, 0, 0)]);
    expect(s.rounds).toBe(4); // la de 0 hoyos no cuenta
    expect(s.full18).toBe(2);
    expect(s.avgScore18).toBe(87);
    expect(s.best18).toBe(84);
    expect(s.avgVsPar).toBe(13); // (18 + 12 + 9) / 3
    expect(s.avgPuttsPerHole).toBe(Math.round((91 / 48) * 100) / 100);
  });
});
