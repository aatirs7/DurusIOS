import { SURAHS } from "@/quran/tanzil";

import { jumpsOf } from "./AyahPicker";

it("a long surah's jumps are inside it, and never more than fit in one line", () => {
  for (const { ayahs } of SURAHS) {
    const j = jumpsOf(ayahs);
    expect(j.length).toBeLessThanOrEqual(6);
    for (const n of j) expect(n).toBeLessThanOrEqual(ayahs);
  }
  expect(jumpsOf(7)).toEqual([]);
  expect(jumpsOf(286)).toEqual([1, 50, 100, 150, 200, 250]);
});
