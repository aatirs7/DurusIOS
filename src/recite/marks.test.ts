import { vowelNote, applyChecker, heardTo, type Mark } from "./marks";

/* The checker's events become the marks the reader shows, and positions become how far each ayah was heard. */

const at = { surah: 1, ayah: 2, word: 3 };
const ev = (id: string, state: "suspected" | "confirmed" | "resolved" | "uncertain", errorClass: string, due?: true) =>
  ({ id, state, errorClass, location: at, due }) as Parameters<typeof applyChecker>[1];
const shown = (m: Mark[]) => m.filter((x) => x.confirmed).map((x) => `${x.id}:${x.kind}`);

describe("applyChecker", () => {
  it("never shows a plain suspicion", () => {
    expect(shown(applyChecker([], ev("a", "suspected", "wrong_word")))).toEqual([]);
  });

  it("shows a wrong word once it is confirmed", () => {
    let m = applyChecker([], ev("a", "suspected", "wrong_word"));
    m = applyChecker(m, ev("a", "confirmed", "wrong_word"));
    expect(shown(m)).toEqual(["a:wrong"]);
    expect(m).toHaveLength(1);
  });

  it("shows a word left out as soon as it is owed, before it is confirmed", () => {
    let m = applyChecker([], ev("b", "suspected", "omitted_word"));
    expect(shown(m)).toEqual([]);
    m = applyChecker(m, ev("b", "suspected", "omitted_word", true));
    expect(shown(m)).toEqual(["b:missed"]);
  });

  it("takes a mark down when the reciter corrects it, or it is too unclear", () => {
    const m = applyChecker([], ev("c", "confirmed", "added_word"));
    expect(applyChecker(m, ev("c", "resolved", "added_word"))).toEqual([]);
    const d = applyChecker([], ev("d", "suspected", "omitted_word", true));
    expect(applyChecker(d, ev("d", "uncertain", "omitted_word"))).toEqual([]);
  });

  it("names tajweed notes in plain words, and ignores classes it does not know", () => {
    const m = applyChecker([], ev("e", "confirmed", "ghunna"));
    expect(m[0]).toMatchObject({ kind: "tajweed", note: "hold the ghunna" });
    expect(applyChecker([], ev("f", "confirmed", "something_new"))).toEqual([]);
  });
});

describe("a vowel heard wrong (Tilawa v5)", () => {
  it("says which is written and which was heard", () => {
    expect(vowelNote("لaيلu", "لaيلa")).toBe("damma, heard as fatha");
    const [m] = applyChecker([], { ...ev("v", "confirmed", "short_vowel"), expected: "لAهa", observed: "لAهi" });
    expect(m).toMatchObject({ kind: "tajweed", confirmed: true, note: "fatha, heard as kasra" });
  });

  it("only when the vowel is all that differs", () => {
    expect(vowelNote("لaيلu", "لaيل")).toBeNull();
    expect(vowelNote("لaيلu", "لiيلa")).toBeNull();
    expect(vowelNote("سaلa", "صaلa")).toBeNull();
    expect(vowelNote(undefined, "a")).toBeNull();
    expect(vowelNote("قAلa", "قaلa", "vowel_length")).toBe("long vowel, heard short");
    expect(vowelNote("قaلa", "قAلa", "vowel_length")).toBe("short vowel, heard long");
    expect(vowelNote("وaلaا", "فaلaا", "letter")).toBe("waw و\u200e, heard as fa ف\u200e");
    expect(vowelNote("وaلaا", "فaلaا", "consonant_h_ha")).toBeNull();
  });
});

describe("heardTo", () => {
  it("keeps the furthest word heard in an ayah", () => {
    let h = heardTo({}, { surah: 1, ayah: 2, word: 3 }, null);
    h = heardTo(h, { surah: 1, ayah: 2, word: 2 }, null);
    expect(h).toEqual({ "1:2": 3 });
  });

  it("counts earlier ayahs of the passage as said through", () => {
    const h = heardTo({ "1:2": 1 }, { surah: 1, ayah: 4, word: 1 }, { surah: 1, fromAyah: 2 });
    expect(h).toEqual({ "1:2": 999, "1:3": 999, "1:4": 1 });
  });

  it("ignores a place outside the passage (a repeated line heard elsewhere)", () => {
    const part = { surah: 55, fromAyah: 21, toAyah: 30 };
    expect(heardTo({}, { surah: 55, ayah: 34, word: 1 }, part)).toEqual({});
    expect(heardTo({}, { surah: 55, ayah: 13, word: 1 }, part)).toEqual({});
    expect(heardTo({}, { surah: 1, ayah: 2, word: 1 }, part)).toEqual({});
  });
});
