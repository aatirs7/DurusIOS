import { parseTranslation } from "./qf";
import { DEFAULT_SHARE_PARTS, composeShare, effectiveParts, plainTranslation, shareReference, type ShareInput } from "./share";

const one: ShareInput = {
  surahName: "Al-Ikhlaas",
  surah: 112,
  from: 1,
  to: 1,
  arabic: ["قُلْ هُوَ ٱللَّهُ أَحَدٌ"],
  translation: ["Say, He is Allah, [who is] One,"],
  translationName: "Saheeh International",
  parts: DEFAULT_SHARE_PARTS,
};

describe("ayah share text", () => {
  it("sends Arabic, translation, reference with attribution, and the link by default", () => {
    const { message, blocks } = composeShare(one);
    expect(message).toBe("قُلْ هُوَ ٱللَّهُ أَحَدٌ\n\nSay, He is Allah, [who is] One,\n\nAl-Ikhlaas 112:1, Saheeh International\ndurus.space");
    expect(blocks.map((b) => b.kind)).toEqual(["arabic", "translation", "reference", "link"]);
  });

  it("sends just the reference", () => {
    const { message } = composeShare({ ...one, parts: { arabic: false, translation: false, reference: true } });
    expect(message).toBe("Al-Ikhlaas 112:1\ndurus.space");
  });

  it("keeps the translation's name when the reference is off", () => {
    const { message } = composeShare({ ...one, parts: { arabic: false, translation: true, reference: false } });
    expect(message).toBe("Say, He is Allah, [who is] One,\n\nTranslation: Saheeh International\ndurus.space");
  });

  it("leaves the attribution out with no translation", () => {
    const { message } = composeShare({ ...one, parts: { arabic: true, translation: false, reference: true } });
    expect(message).toBe("قُلْ هُوَ ٱللَّهُ أَحَدٌ\n\nAl-Ikhlaas 112:1\ndurus.space");
  });

  it("numbers each ayah of a passage and gives the range", () => {
    const { message } = composeShare({
      ...one,
      from: 1,
      to: 2,
      arabic: ["قُلْ هُوَ ٱللَّهُ أَحَدٌ", "ٱللَّهُ ٱلصَّمَدُ"],
      translation: ["Say, He is Allah, [who is] One,", "Allah, the Eternal Refuge."],
    });
    expect(message).toBe(
      "قُلْ هُوَ ٱللَّهُ أَحَدٌ (١) ٱللَّهُ ٱلصَّمَدُ (٢)\n\n(1) Say, He is Allah, [who is] One,\n(2) Allah, the Eternal Refuge.\n\nAl-Ikhlaas 112:1-2, Saheeh International\ndurus.space",
    );
    expect(shareReference({ surahName: "Al-Baqara", surah: 2, from: 255, to: 257 })).toBe("Al-Baqara 2:255-257");
  });

  it("drops a translation that is missing, and never sends nothing", () => {
    const offline = { ...one, translation: null };
    expect(effectiveParts(offline, { arabic: false, translation: true, reference: false })).toEqual({ arabic: false, translation: false, reference: true });
    expect(composeShare({ ...offline, parts: { arabic: false, translation: true, reference: false } }).message).toBe("Al-Ikhlaas 112:1\ndurus.space");
    /* One ayah of a passage without a translation drops the whole translation. */
    const gap = { ...one, to: 2, arabic: ["a", "b"], translation: ["x", null] };
    expect(effectiveParts(gap, DEFAULT_SHARE_PARTS).translation).toBe(false);
    expect(composeShare(gap).message).not.toContain("Saheeh");
  });

  it("drops footnote marks from a translation", () => {
    const parts = parseTranslation("Alif, Lam, Mim.<sup foot_note=194645>1</sup> This is the Book<sup foot_note=2>2</sup> .");
    expect(plainTranslation(parts)).toBe("Alif, Lam, Mim. This is the Book.");
    expect(plainTranslation(null)).toBeNull();
    expect(plainTranslation([{ text: "  " }])).toBeNull();
  });
});
