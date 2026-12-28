import { todayPick } from "./todayPick";
import { DAILY } from "./whyAyah";

const at = (day: number, hour: number) => new Date(2026, 11, 28 + day, hour, 1);
const key = (d: Date) => `${todayPick(d).surah}:${todayPick(d).ayah ?? 0}`;

it("is the same all day and another the next, for a year", () => {
  for (let day = 0; day < 366; day++) {
    for (const hour of [6, 12, 23]) expect(key(at(day, hour))).toBe(key(at(day, 0)));
    expect(key(at(day + 1, 0))).not.toBe(key(at(day, 23)));
  }
});

it("goes through every ayah of the list, none twice in the same three weeks", () => {
  const year = Array.from({ length: 366 }, (_, day) => key(at(day, 9)));
  expect(new Set(year).size).toBe(DAILY.length + 1);
  year.forEach((k, i) => k !== "18:0" && expect(year.slice(i + 1, i + 21)).not.toContain(k));
});
