import { foldStatus, type StatusEvent } from "./status";
import { runsOf, spell, weekOf } from "./week";
import { pageTitle } from "./pages";

const today = "2026-12-17";
const since = Date.parse("2026-12-11T00:00:00");
const base = { log: {}, spent: {}, events: [] as StatusEvent[], maps: foldStatus([]), revisions: {}, today, since };

it("adds up the week, and compares it with the one before", () => {
  const log = { "2026-12-08": [0, 1], "2026-12-16": [7, 8, 9], "2026-12-17": [9, 300] };
  const w = weekOf({ ...base, log, spent: { "2026-12-17": { read: 300, listen: 60, recite: 0 }, "2026-12-01": { read: 9999, listen: 0, recite: 0 } } });
  expect(w.days).toHaveLength(7);
  expect([w.seconds, w.ayahs, w.before, w.streak]).toEqual([360, 5, 2, 2]);
  expect(w.mostly).toEqual({ surah: 2, ayahs: 3 });
  expect(w.places).toEqual([7, 8, 9, 300]);
  expect(runsOf(w.places, 1000)).toHaveLength(2);
});
it("a day not begun yet does not end the run of days", () => {
  expect(weekOf({ ...base, log: { "2026-12-15": [1], "2026-12-16": [2] } }).streak).toBe(2);
  expect(weekOf({ ...base, log: { "2026-12-15": [1] } }).streak).toBe(0);
});
it("counts an ayah new to memory once, only this week and only if it still is", () => {
  const at = since + 1000;
  const events: StatusEvent[] = [
    { type: "surah_status_set", at: since - 1000, surah: 114, memorized: true },
    { type: "ayah_status_set", at, index: 10, memorized: true },
    { type: "ayah_status_set", at: at + 1, index: 10, memorized: true },
    { type: "ayah_status_set", at, index: 11, memorized: true },
    { type: "ayah_status_set", at: at + 2, index: 11, memorized: false },
  ];
  const w = weekOf({ ...base, events, maps: foldStatus(events), revisions: { a: { last: at }, b: { last: since - 5 } } });
  expect([w.memorized, w.revised]).toEqual([1, 1]);
});
it("says time plainly", () => {
  expect([0, 20, 60, 3600, 5040].map(spell)).toEqual(["0 min", "Under 1 min", "1 min", "1 h", "1 h 24 min"]);
});
it("titles a shared page", () => {
  expect(pageTitle(1)).toEqual({ name: "Surah Al-Faatiha", ayahs: "Ayahs 1 to 7" });
  expect(pageTitle(50)).toEqual({ name: "Surah Aal-i-Imraan", ayahs: "Ayahs 1 to 9" });
  expect(pageTitle(604)).toEqual({ name: "Surahs Al-Ikhlaas, Al-Falaq and An-Naas", ayahs: "Al-Ikhlaas 1 to 4, Al-Falaq 1 to 5, An-Naas 1 to 6" });
  for (let p = 1; p <= 604; p++) expect(pageTitle(p).ayahs).not.toMatch(/undefined|NaN/);
});
