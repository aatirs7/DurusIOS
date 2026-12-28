import type { WordVerifier } from "@tilawa/core";

import { LETTER, LENGTH, changes, kindOf, sureness, widened, withLetters } from "./letters";

const TOKENS = "|" + "اوفلمن".padEnd(36, "x");
const spec = { tokens: TOKENS } as WordVerifier["spec"];
const id = (c: string) => [...TOKENS].indexOf(c) + 1;
/* Scores that clearly say `text`, two frames a letter. */
const saying = (text: string) => {
  const out = new Float32Array(text.length * 2 * 38).fill(-9);
  [...text].forEach((c, i) => {
    out[(i * 2) * 38 + id(c)] = -0.01;
    out[(i * 2 + 1) * 38] = -0.01;
  });
  return out;
};

const index = { phonemes: "منولمنفلمالم", words: [{ start: 0, end: 2 }, { start: 2, end: 5 }, { start: 5, end: 6 }, { start: 6, end: 9 }, { start: 9, end: 12 }] };
const site = (wi: number, more = {}) => ({ wi, prevWi: wi ? wi - 1 : null, nextWi: wi < 4 ? wi + 1 : null, occurrence: 0, confidence: 0.9, isExactForm: () => false, ...more });
const word = (wi: number) => index.phonemes.slice(index.words[wi].start, index.words[wi].end);

async function look(wi: number, said: string, more = {}, classes: string[] = ["short_vowel", LETTER], ix: object = index) {
  const data = saying((wi ? word(wi - 1) : "") + said + (wi < 4 ? word(wi + 1) : ""));
  const backend = { name: "t", run: async () => ({ log_probs: { data } }), release: async () => undefined };
  const own = [{ siteKey: "own" }];
  const v = withLetters(((_: unknown, b: typeof backend) => ({ verifyWord: async () => (await b.run(), own), release: b.release })) as never, spec, backend as never);
  const out = await v.verifyWord(site(wi, more) as never, () => null, 0, ix as never, { classes } as never);
  expect(out[0]).toBe(own[0]);
  return out.slice(1).map((x) => [x.judgment.errorClass, x.judgment.state, x.judgment.expected, x.judgment.observed]);
}

/* The slow way, to check the quick one: every way of timing one spelling, frame by frame. */
function spelled(lp: ArrayLike<number>, frames: number, ids: number[]): number {
  const token = (s: number) => (s & 1 ? ids[s >> 1] : 0);
  const walk = (t: number, s: number): number => {
    const here = Math.exp(lp[t * 38 + token(s)]);
    if (t === frames - 1) return s >= ids.length * 2 - 1 ? here : 0;
    let on = walk(t + 1, s);
    if (s < ids.length * 2) on += walk(t + 1, s + 1);
    if (s & 1 && s + 2 < ids.length * 2 && token(s) !== token(s + 2)) on += walk(t + 1, s + 2);
    return here * on;
  };
  return walk(0, 0) + walk(0, 1);
}
/* A word at `from..to` of the sounds, with any end of what is before it and any beginning of what is after. */
function inPart(lp: ArrayLike<number>, frames: number, ids: number[], from: number, to: number): number {
  let sum = 0;
  for (let a = 0; a <= from; a++) for (let b = to; b <= ids.length; b++) sum += spelled(lp, frames, ids.slice(a, b));
  return Math.log(sum);
}

it("hears fa for wa, and wa for fa", async () => {
  expect(await look(1, "فلم")).toEqual([[LETTER, "confirmed", "ولم", "فلم"]]);
  expect(await look(3, "ولم")).toEqual([[LETTER, "confirmed", "فلم", "ولم"]]);
});

it("says nothing of a word said as written, another letter, another reading, or when it was not asked", async () => {
  expect(await look(1, "ولم")).toEqual([]);
  expect(await look(4, "الم")).toEqual([]);
  /* "نلم" is not a word here, so it is not tried. */
  expect(await look(1, "نلم")).toEqual([]);
  expect(await look(1, "فلم", { isExactForm: () => true })).toEqual([]);
  expect(await look(1, "فلم", {}, ["short_vowel"])).toEqual([]);
  /* Nor of a word the listener itself was unsure of. */
  expect(await look(1, "فلم", { confidence: 0.4 })).toEqual([]);
});

it("leaves a word alone that is said with that letter when it is not joined to the next", async () => {
  const joined = { ...index, isolatedWordForms: index.words.map((_, i) => (i === 1 ? "فل" : word(i))) };
  expect(await look(1, "فلم", {}, undefined, joined)).toEqual([]);
});

it("leaves Tilawa's own answer when its question fails", async () => {
  expect(await look(1, "فلم", { isExactForm: () => { throw new Error("x"); } })).toEqual([]);
});

it("finds every one sound change as far off as spelling it out in full", () => {
  const tokens = [..."ءبتثجحخدذرزسشصضطظعغفقكلمنهويaiuAIU"];
  const of = (c: string) => tokens.indexOf(c) + 1;
  const frames = 9;
  let seed = 3;
  const lp = new Float32Array(frames * 38);
  for (let t = 0; t < frames; t++) {
    const row = Array.from({ length: 38 }, () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * 6);
    const all = Math.log(row.reduce((n, v) => n + Math.exp(v), 0));
    row.forEach((v, j) => (lp[t * 38 + j] = v - all));
  }
  const text = "بaلا".replace("ا", "A") + "م";
  const ids = [...text].map(of);
  for (const cut of [false, true]) {
    const { written, found } = changes(lp, frames, ids, 1, 4, of, cut);
    const slow = (x: number[]) => inPart(lp, frames, x, 1, cut ? 3 : 4);
    expect(written).toBeCloseTo(slow(ids), 4);
    expect(found.length).toBeGreaterThan(3);
    for (const c of found) {
      const other = [...ids];
      other[c.at + 1] = of(c.sound);
      expect(c.score).toBeCloseTo(slow(other) - written, 4);
    }
  }
});

it("does not mind that the next word is cut off", async () => {
  const data = saying("من" + "ولم" + "ن");
  const backend = { name: "t", run: async () => ({ log_probs: { data } }), release: async () => undefined };
  const v = withLetters(((_: unknown, b: typeof backend) => ({ verifyWord: async () => (await b.run(), []), release: b.release })) as never, spec, backend as never);
  expect(await v.verifyWord(site(1) as never, () => null, 0, { phonemes: "منولمنفلم", words: [{ start: 0, end: 2 }, { start: 2, end: 5 }, { start: 5, end: 9 }] } as never, { classes: [LETTER] } as never)).toEqual([]);
});

it("names the kind of change, and leaves some alone", () => {
  expect(kindOf("وaمA", 0, "ف", "")).toBe("wafa");
  expect(kindOf("سaلAم", 0, "ص", "")).toBe("close");
  expect(kindOf("سaلAم", 2, "م", "")).toBe("far");
  expect(kindOf("سaلAم", 3, "a", "")).toBe("long>short");
  expect(kindOf("سaلAمu", 5, "U", "")).toBe("short>longEnd");
  expect(kindOf("سaلAم", 1, "i", "")).toBe("vowel");
  expect(kindOf("سaلAم", 1, "ل", "")).toBeNull();
  expect(kindOf("حaققi", 2, "ك", "")).toBeNull();
  expect(kindOf("فi", 0, "و", "")).toBeNull();
  expect(kindOf("فaلaم", 0, "و", "مiں")).toBeNull();
});

it("is surer when the other sound is much likelier, and less when other sounds are in doubt too", () => {
  const sure = (score: number, rest: { at: number; sound: string; score: number }[] = []) => {
    const c = { at: 0, sound: "ص", score };
    return sureness(c, [c, ...rest], "close", "سص", false, 0.95, -0.05);
  };
  expect(sure(12)).toBeGreaterThan(sure(6));
  expect(sure(12, [{ at: 3, sound: "a", score: 5 }])).toBeLessThan(sure(12));
});

/* A friend's phone, 17 Dec: "it corrects mistakes that aren't there", on فى after من, twice. */
it("never judges a word of two sounds, or the fa after a hidden noon", async () => {
  const of = (words: string[]) => {
    let at = 0;
    return { phonemes: words.join(""), words: words.map((w) => ({ start: at, end: (at += w.length) })) };
  };
  const heard = async (words: string[], said: string) => {
    const tokens = "|" + "اوفلمنں".padEnd(36, "x");
    const at = (c: string) => [...tokens].indexOf(c) + 1;
    const text = words[0] + said + words[2];
    const data = new Float32Array(text.length * 2 * 38).fill(-9);
    [...text].forEach((c, i) => ((data[i * 2 * 38 + at(c)] = -0.01), (data[(i * 2 + 1) * 38] = -0.01)));
    const backend = { name: "t", run: async () => ({ log_probs: { data } }), release: async () => undefined };
    const v = withLetters(((_: unknown, b: typeof backend) => ({ verifyWord: async () => (await b.run(), []), release: b.release })) as never, { tokens } as never, backend as never);
    return (await v.verifyWord({ wi: 1, prevWi: 0, nextWi: 2, occurrence: 0, confidence: 0.9, isExactForm: () => false } as never, () => null, 0, of(words) as never, { classes: [LETTER] } as never)).length;
  };
  expect(await heard(["من", "فلم", "لا"], "ولم")).toBe(1);
  expect(await heard(["مں", "فلم", "لا"], "ولم")).toBe(0);
  expect(await heard(["من", "فل", "لا"], "ول")).toBe(0);
});

it("hears a long vowel said short, and a vowel said for another", async () => {
  const tokens = "|" + "قلAaim".padEnd(36, "x");
  const at = (c: string) => [...tokens].indexOf(c) + 1;
  const words = ["قلa", "قAلa", "لقa"];
  let n = 0;
  const ix = { phonemes: words.join(""), words: words.map((w) => ({ start: n, end: (n += w.length) })) };
  const heard = async (said: string) => {
    const text = words[0] + said + words[2];
    const data = new Float32Array(text.length * 2 * 38).fill(-14);
    [...text].forEach((c, i) => ((data[i * 2 * 38 + at(c)] = -0.01), (data[(i * 2 + 1) * 38] = -0.01)));
    const backend = { name: "t", run: async () => ({ log_probs: { data } }), release: async () => undefined };
    const v = withLetters(((_: unknown, b: typeof backend) => ({ verifyWord: async () => (await b.run(), []), release: b.release })) as never, { tokens } as never, backend as never);
    return (await v.verifyWord({ wi: 1, prevWi: 0, nextWi: 2, occurrence: 0, confidence: 0.95, isExactForm: () => false } as never, () => null, 0, ix as never, { classes: ["short_vowel", LETTER] } as never)).map((x) => x.judgment.errorClass);
  };
  expect(await heard("قAلa")).toEqual([]);
  expect(await heard("قaلa")).toEqual([LENGTH]);
  expect(await heard("قAلi")).toEqual(["short_vowel"]);
});

it("never passes on Tilawa's own hint about a vowel's length", async () => {
  const own = [{ judgment: { errorClass: LENGTH, state: "confirmed", score: 20 } }];
  const v = withLetters((() => ({ verifyWord: async () => own, release: async () => undefined })) as never, spec, { name: "t", run: async () => ({}), release: async () => undefined } as never);
  expect((await v.verifyWord(site(1) as never, () => null, 0, index as never, { classes: ["short_vowel", LENGTH] } as never))[0].judgment.state).toBe("uncertain");
});

it("lets a vowel hint through only when it is sure and the word is long enough", async () => {
  const state = async (wi: number, score: number) => {
    const own = [{ judgment: { errorClass: "short_vowel", state: "confirmed", score } }];
    const v = withLetters((() => ({ verifyWord: async () => own, release: async () => undefined })) as never, spec, { name: "t", run: async () => ({}), release: async () => undefined } as never);
    return (await v.verifyWord(site(wi) as never, () => null, 0, index as never, { classes: ["short_vowel"] } as never))[0].judgment.state;
  };
  expect(await state(1, 12)).toBe("confirmed");
  expect(await state(1, 8)).toBe("uncertain");
  expect(await state(0, 12)).toBe("uncertain");
});

it("takes a little more sound at an ayah's two ends, and only there", () => {
  const words = [1, 1, 1, 2].map((ayah, i) => ({ surah: 1, ayah, word: i === 3 ? 1 : i + 1, start: i, end: i + 1 }));
  const cut = (wi: number, start = 20, end = 40) => {
    const s = widened(site(wi, { cropStartFrame40: start, cropEndFrame40: end }) as never, { words } as never);
    return [s.cropStartFrame40, s.cropEndFrame40];
  };
  expect(cut(0)).toEqual([16, 40]);
  expect(cut(0, 2)).toEqual([0, 40]);
  expect(cut(1)).toEqual([20, 40]);
  expect(cut(2)).toEqual([20, 44]);
  expect(cut(3)).toEqual([16, 44]);
  /* Never so much that the piece is too long to be looked at. */
  expect(cut(2, 20, 110)).toEqual([20, 112]);
  expect(cut(3, 20, 113)).toEqual([20, 113]);
});
