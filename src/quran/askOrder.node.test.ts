/* Ayahs before whole surahs (owner, 18 Dec), on the server and on the phone, kept in step. */
import { asksForSurah as serverAsks, ayahsFirst as serverOrder, surahsOnly } from "../../server/ask";
import { asksForSurah, ayahsFirst, needsAyahs } from "./askOrder";

const place = (ref: string, near = false) => ({ ref, reason: ref, ...(near ? { near: true } : {}) });
const refs = (a: { results: { ref: string }[] }) => a.results.map((r) => r.ref);

describe("ayahs before whole surahs", () => {
  const judgement = { line: "", results: [place("99"), place("21:47"), place("101"), place("39:68-70")] };

  test("a topic question gets its ayahs first and the whole surahs after, each in its own order", () => {
    const q = "what will happen to us on judgment day";
    expect(refs(serverOrder(judgement, q))).toEqual(["21:47", "39:68-70", "99", "101"]);
    expect(refs(ayahsFirst(judgement, q))).toEqual(["21:47", "39:68-70", "99", "101"]);
  });

  test("a surah asked for by name, or by the word, leads", () => {
    const a = { line: "", results: [place("18:9-18"), place("18"), place("18:60-69")] };
    for (const q of ["al kahf", "kahf", "surah kahf", "a surah for protection", "yaseen", "the three quls", "hajj", "yusuf"]) {
      expect(serverAsks(q)).toBe(true);
      expect(asksForSurah(q)).toBe(true);
    }
    expect(refs(serverOrder(a, "al kahf"))).toEqual(["18", "18:9-18", "18:60-69"]);
    expect(refs(ayahsFirst(a, "al kahf"))).toEqual(["18", "18:9-18", "18:60-69"]);
  });

  test("a story or a topic that only mentions a name is not asking for a surah", () => {
    for (const q of ["story of yusuf", "i feel anxious", "what does the quran say about hajj", "the night journey", "day of judgement", "how should we treat our parents"]) {
      expect(serverAsks(q)).toBe(false);
      expect(asksForSurah(q)).toBe(false);
    }
  });

  test("places only close to the search stay last, ayahs first among them too", () => {
    const a = { line: "", results: [place("55"), place("55:72"), place("56", true), place("47:15", true)] };
    expect(refs(serverOrder(a, "hur al ayn"))).toEqual(["55:72", "55", "47:15", "56"]);
    expect(refs(ayahsFirst(a, "hur al ayn"))).toEqual(["55:72", "55", "47:15", "56"]);
  });

  test("nothing to move: the same object comes back, so a list does not redraw", () => {
    const a = { line: "", results: [place("2:255"), place("13:28")] };
    expect(serverOrder(a, "peace")).toBe(a);
    expect(ayahsFirst(a, "peace")).toBe(a);
    const b = { line: "", results: [place("2:255"), place("94")] };
    expect(ayahsFirst(b, "ease")).toBe(b);
  });

  test("whole surahs only, from before ayahs led, is asked again; not when a surah was asked for, and not once remade", () => {
    const old = { line: "", results: [place("99"), place("101"), place("81")] };
    expect(surahsOnly(old)).toBe(true);
    expect(surahsOnly({ results: [place("12")] })).toBe(false);
    expect(needsAyahs(old, "day of judgement")).toBe(true);
    expect(needsAyahs({ ...old, ayahsFirst: true }, "day of judgement")).toBe(false);
    expect(needsAyahs({ results: [place("112"), place("113"), place("114")] }, "the three quls")).toBe(false);
    expect(needsAyahs({ results: [place("12")] }, "story of yusuf")).toBe(false);
    expect(needsAyahs(null, "x")).toBe(false);
  });
});
