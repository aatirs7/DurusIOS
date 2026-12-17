import type { WordVerifier } from "@tilawa/core";

import { LETTER, nearWords, spelled, withLetters } from "./letters";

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

it("sums every way of timing a spelling", () => {
  /* One letter in two frames: letter-silence, silence-letter, letter-letter. */
  const lp = [0.5, 0.5, 0.5, 0.5].map(Math.log);
  expect(Math.exp(spelled(lp, 2, [1], 2))).toBeCloseTo(0.75);
  expect(spelled(lp, 2, [1, 1, 1], 2)).toBe(-Infinity);
});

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
  expect((await look(1, "فلم", { confidence: 0.4 }))[0][1]).toBe("uncertain");
});

it("leaves a word alone that is said with that letter when it is not joined to the next", async () => {
  const joined = { ...index, isolatedWordForms: index.words.map((_, i) => (i === 1 ? "فل" : word(i))) };
  expect(await look(1, "فلم", {}, undefined, joined)).toEqual([]);
});

it("leaves Tilawa's own answer when its question fails", async () => {
  expect(await look(1, "فلم", { isExactForm: () => { throw new Error("x"); } })).toEqual([]);
});

it("tries only words of the Quran one consonant away, never half of a letter held double", () => {
  const of = (words: string[]) => {
    let at = 0;
    return { phonemes: words.join(""), words: words.map((w) => ({ start: at, end: (at += w.length) })) } as never;
  };
  expect(nearWords(of(["قال", "كال", "قيل", "مال"]), "قال").map((o) => [o.said, o.need])).toEqual([["كال", 12], ["مال", 12]]);
  expect(nearWords(of(["وما", "فما"]), "وما").map((o) => o.need)).toEqual([7]);
  /* و and ف are tried whether or not the other is a word. */
  expect(nearWords(of(["ولم"]), "ولم").map((o) => o.said)).toEqual(["فلم"]);
  expect(nearWords(of(["مننا", "منبا"]), "مننا")).toEqual([]);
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
