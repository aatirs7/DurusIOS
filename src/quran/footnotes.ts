import type { QfChapter, TranslationPart } from "./qf";
import { SURAHS } from "./tanzil";

/*
  A footnote that only points elsewhere ("See footnotes to 2:255.") is
  followed (owner, 17 Dec: "I clicked footnote..."): the notes it points to
  are shown under it, as written. One in ten of Saheeh International's notes
  is like this. It may also point at an ayah, whose translation is shown, or
  at a note that points on again.
*/

/*
  A footnote's number sits raised against the word it belongs to, and the word
  itself is the button (owner, 17 Dec: a loose number broke up the sentence
  and was too small to tap), in the accent colour and nothing more (owner,
  17 Dec: no dotted line). The word is at least five letters of text, so
  "We" takes the word before it along. The words are never changed.
*/
export type Noted = { text: string } | { text: string; note: number; mark: string };
export function footnoted(parts: TranslationPart[]): Noted[] {
  const out: Noted[] = [];
  for (const p of parts) {
    if ("text" in p) {
      out.push({ text: p.text });
      continue;
    }
    const before = out[out.length - 1];
    let word = "";
    if (before && !("note" in before)) {
      word = before.text.match(/\S+\s*$/)?.[0] ?? "";
      if (word.replace(/[^\p{L}]/gu, "").length < 5) word = before.text.match(/\S+\s+\S+\s*$/)?.[0] ?? word;
      before.text = before.text.slice(0, before.text.length - word.length);
      if (!before.text) out.pop();
    }
    out.push({ text: word.trimEnd(), note: p.footnote, mark: p.mark });
    const gap = word.slice(word.trimEnd().length);
    if (gap) out.push({ text: gap });
  }
  return out;
}
const RAISED = "\u2070\u00B9\u00B2\u00B3\u2074\u2075\u2076\u2077\u2078\u2079";
export const superscript = (mark: string) => mark.replace(/\d/g, (d) => RAISED[Number(d)]);

export type Pointer = { surah: number; ayah: number; to: number; note: boolean };

/* The places a note sends you to: refs in a sentence that says "see" or "refer". `note`: to their footnotes, not their text. */
export function pointersIn(text: string, own?: number): Pointer[] {
  const out: Pointer[] = [];
  for (const sentence of text.split(/(?<=[.;)\]])\s+(?=[A-Z([])/)) {
    const from = sentence.search(/\b(see|refer)\b/i);
    if (from < 0) continue;
    const said = sentence.slice(from);
    const note = /note/i.test(said);
    /* "See footnote to verse 10 of this surah." */
    const here = own ? /\b(?:verse|ayah)\s+(\d{1,3})\b(?!\s*:)/i.exec(said) : null;
    if (here && Number(here[1]) >= 1 && Number(here[1]) <= SURAHS[own! - 1].ayahs) out.push({ surah: own!, ayah: Number(here[1]), to: Number(here[1]), note });
    for (const m of said.matchAll(/(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[-\u2013]\s*(\d{1,3})(?!\s*:))?/g)) {
      const [surah, ayah] = [Number(m[1]), Number(m[2])];
      const to = Math.max(ayah, Number(m[3] ?? ayah));
      if (!SURAHS[surah - 1] || ayah < 1 || to > SURAHS[surah - 1].ayahs) continue;
      if (!out.some((p) => p.surah === surah && p.ayah === ayah)) out.push({ surah, ayah, to: Math.min(to, ayah + 4), note });
    }
  }
  return out.slice(0, 4);
}
const PREVIOUS = /\b(?:see|refer to)\s+(?:the\s+)?previous\s+(?:foot)?note/i;

export type Followed = { where: string; notes: { mark: string; word: string; text: string }[]; verse: string | null };

/* What a note points to, and what that points to if it only points on. `load`: a surah in the same translation, from the phone. */
export async function follow(note: { id: number; key: string }, text: string, load: (surah: number) => Promise<QfChapter>): Promise<Followed[]> {
  const out: Followed[] = [];
  const seen = new Set<string>([note.key]);
  if (PREVIOUS.test(text)) {
    const c = await load(Number(note.key.split(":")[0]));
    const all = c.ayahs.flatMap((a) => footnoted(a.translation ?? []).flatMap((p) => ("note" in p ? [{ ...p, key: a.key }] : [])));
    const i = all.findIndex((p) => p.note === note.id);
    const p = i > 0 ? all[i - 1] : undefined;
    if (p && c.footnotes[p.note]) out.push({ where: whereOf(p.key), notes: [{ mark: p.mark, word: p.text, text: c.footnotes[p.note] }], verse: null });
  }
  const walk = async (from: string, deep: number, own: number) => {
    for (const p of pointersIn(from, own)) {
      const c = await load(p.surah);
      for (let a = p.ayah; a <= p.to; a++) {
        const key = `${p.surah}:${a}`;
        /* Its own ayah's other notes are already in front of you. */
        if (seen.has(key)) continue;
        seen.add(key);
        const ayah = c.ayahs[a - 1];
        if (!ayah) continue;
        const notes = p.note ? footnoted(ayah.translation ?? []).flatMap((x) => ("note" in x && c.footnotes[x.note] ? [{ mark: x.mark, word: x.text, text: c.footnotes[x.note] }] : [])) : [];
        const verse = notes.length > 0 ? null : (ayah.translation ?? []).map((x) => ("text" in x ? x.text : "")).join("").trim() || null;
        if (notes.length > 0 || verse) out.push({ where: whereOf(key), notes, verse });
        if (deep > 0) for (const n of notes) if (n.text.length < 90) await walk(n.text, deep - 1, p.surah);
      }
    }
  };
  await walk(text, 2, Number(note.key.split(":")[0]));
  return out.slice(0, 8);
}
const whereOf = (key: string) => `${SURAHS[Number(key.split(":")[0]) - 1].en} ${key}`;
