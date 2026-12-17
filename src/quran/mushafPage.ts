import { lineEms, isCentred } from "./mushafFit";
import { pageOf, pageRange, PAGES } from "./pages";
import { SURAHS } from "./tanzil";
import { refOf } from "./text";

/*
  A page of the printed mushaf as the 15 rows it is drawn in. The server sends
  each line's words (server/mushaf.ts); which ayah a word is in, and where the
  surah titles and basmalas go, are worked out here from the page breaks.
*/
export type MushafWord = {
  /* The word, with any tajweed marks still in it ({g...}); read with runs(). */
  text: string;
  /* Global index of its ayah. */
  ayah: number;
  /* Which word of its ayah, from 1, as the reciting engine counts them (all but 2:181, 8:6, 13:37 and 37:130, where it counts one more). */
  n: number;
  end: boolean;
  /* The words beside it on the page, whose letters settle some tajweed rules (src/quran/tajweedAt.ts). */
  before?: string;
  after?: string;
};
export type MushafRow =
  | { kind: "title"; surah: number }
  | { kind: "basmala"; surah: number }
  | { kind: "blank" }
  | { kind: "line"; words: MushafWord[]; centred: boolean; ems: number };

const DIGITS = /^[\u0660-\u0669]+$/;

/* The basmala in the Hafs font's spelling, copied from 1:1 of the mushaf text (bismi-llahi-r-rahmani-r-rahim); a test checks it. */
export const BASMALA = "\u0628\u0650\u0633\u06E1\u0645\u0650 \u0671\u0644\u0644\u0651\u064E\u0647\u0650 \u0671\u0644\u0631\u0651\u064E\u062D\u06E1\u0645\u064E\u0670\u0646\u0650 \u0671\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u0650";

/* What comes before a surah's first ayah: its title, then the basmala, which Al-Faatiha has as an ayah and At-Tawbah not at all. */
const opening = (surah: number): MushafRow[] => (surah === 1 || surah === 9 ? [{ kind: "title", surah }] : [{ kind: "title", surah }, { kind: "basmala", surah }]);

export function mushafRows(page: number, raw: string[]): MushafRow[] {
  const lines = greyMerged(raw);
  const [from, to] = pageRange(page);
  let ayah = from;
  const rows: MushafRow[] = [];
  let empty = 0;
  let n = 0;
  for (let i = 0; i < 15; i++) {
    const line = lines[i] ?? "";
    if (!line) {
      empty++;
      continue;
    }
    if (empty > 0) {
      const { surah, ayah: first } = refOf(ayah);
      /* One line short (page 77): the title is at the foot of the page before. */
      const open = first === 1 ? opening(surah).slice(-empty) : [];
      for (let k = open.length; k < empty; k++) rows.push({ kind: "blank" });
      rows.push(...open);
      empty = 0;
    }
    const words = line.split("|").map((text): MushafWord => {
      const end = DIGITS.test(text);
      n = end ? 0 : n + 1;
      return { text, ayah: end ? ayah++ : ayah, n, end };
    });
    rows.push({ kind: "line", words, centred: isCentred(page, i + 1), ems: lineEms(page, i + 1) });
  }
  const words = rows.flatMap((r) => (r.kind === "line" ? r.words.filter((w) => !w.end) : []));
  words.forEach((w, i) => {
    if (i > 0) w.before = words[i - 1].text;
    if (i + 1 < words.length) w.after = words[i + 1].text;
  });
  /* The ayahs do not add up: not this page's text, so it is not shown. */
  if (ayah !== to) return [];
  /* Pages 1 and 2 are short by design; on any other an empty foot holds the next surah's title. */
  if (empty > 0 && page > 2 && page < PAGES) {
    const { surah, ayah: first } = refOf(to);
    const open = first === 1 ? opening(surah).slice(0, empty) : [];
    rows.push(...open);
    for (let k = open.length; k < empty; k++) rows.push({ kind: "blank" });
  }
  return rows;
}

/* A surah's ayahs as the mushaf's words, tajweed marks and all, from the pages it is on; null unless every ayah is there. */
export function surahWords(surah: number, pageLines: (page: number) => string[] | undefined): string[][] | null {
  const { start, ayahs } = SURAHS[surah - 1];
  const out: string[][] = Array.from({ length: ayahs }, () => []);
  for (let page = pageOf(start); page <= pageOf(start + ayahs - 1); page++) {
    const lines = pageLines(page);
    if (!lines) return null;
    for (const row of mushafRows(page, lines)) if (row.kind === "line") for (const w of row.words) if (!w.end && w.ayah >= start && w.ayah < start + ayahs) out[w.ayah - start].push(w.text);
  }
  return out.every((x) => x.length > 0) ? out : null;
}

/* Tajweed colours, by the letter the server marks them with (server/mushaf.ts). */
export type TajweedRule = "s" | "n" | "p" | "o" | "l" | "g" | "q";
export type Run = { text: string; rule: TajweedRule | null };

/*
  A word cut where its colour changes. "w" (a noon merged with no hum) is
  coloured as the printed Tajweed Quran does it: the noon that is not heard is
  grey, and the laam or raa it goes into, which is heard, stays plain.
*/
export function runs(text: string): Run[] {
  const out: Run[] = [];
  for (const m of text.matchAll(/\{([a-z])([^}]*)\}|([^{}]+)/g)) {
    const rule = !m[1] ? null : m[1] !== "w" ? (m[1] as TajweedRule) : /^\u0646\u0652?$/.test(m[2]) ? "s" : null;
    out.push({ text: m[1] ? m[2] : m[3], rule });
  }
  return out;
}
/* The same print greys a noon merged with a hum too, and greens the letter it goes into: the next word's, which may be on the next line. */
export function greyMerged(lines: readonly string[]): string[] {
  return lines.map((line, i) => `${line}~${lines[i + 1] ?? ""}`.replace(/\{g\u0646\}(?=[|~]\{g[\u064A\u0645\u0646\u0648])/g, "{s\u0646}").split("~")[0]);
}
export const plain = (text: string) => text.replace(/\{[a-z]|\}/g, "");
