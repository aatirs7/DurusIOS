/*
  The printed mushaf as text: every page as its 15 lines, for the app to draw
  in the King Fahd Complex's own Hafs typeface (owner, 17 Dec: a real mushaf
  without downloading a page the first time it is opened). All 604 pages come
  to about 0.4 MB, where the page fonts are 45 MB.

  A line is its words joined by "|" (a word can hold a space: the hizb sign).
  An ayah's end is a word of Arabic digits. Letters under a tajweed rule are
  wrapped as {x...}, x one of:
    s  not pronounced (joining alif, a lam before a sun letter, silent letters)
    n  natural lengthening          p  lengthening when stopping
    o  lengthening of 4 or 5        l  lengthening of 6
    g  ghunnah (nasal)              w  merged without ghunnah
    q  qalqalah (echo)

  Quran Foundation marks the rules on another spelling of the text (Uthmani,
  not the Hafs font's), so each rule is carried over letter by letter. A word
  whose letters do not match one to one is left without colours, never guessed.
*/
const RULES: Record<string, string> = {
  ham_wasl: "s",
  laam_shamsiyah: "s",
  slnt: "s",
  idgham_mutajanisayn: "s",
  idgham_mutaqaribayn: "s",
  madda_normal: "n",
  "custom-alef-maksora": "n",
  madda_permissible: "p",
  madda_obligatory_monfasel: "o",
  madda_obligatory_mottasel: "o",
  madda_necessary: "l",
  ghunnah: "g",
  idgham_ghunnah: "g",
  ikhafa: "g",
  ikhafa_shafawi: "g",
  idgham_shafawi: "g",
  iqlab: "g",
  idgham_wo_ghunnah: "w",
  qalaqah: "q",
};

const DAGGER = "\u0670";
/* Vowel and pause marks that sit on the letter before them. The dagger alif is a sound of its own. */
const MARK = /[\u0610-\u061A\u064B-\u065F\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/;
/* Not letters: lengthening strokes, joiners, spaces, the hizb and sajdah signs. */
const SKIP = /[\u0640\u200B-\u200D\u2060\uFEFF \u00A0\u06DE\u06E9]/;

type Unit = { text: string; letter: string | null };
/* One name for a letter the two spellings write differently. */
const NAMES: Record<string, string> = { "\u0649": "\u064A", "\u066E": "\u064A", "\u0671": "\u0627", "\u0623": "\u0627", "\u0625": "\u0627", "\u0622": "\u0627", "\u0624": "\u0648" };
const name = (c: string) => NAMES[c] ?? c;

function units(word: string): Unit[] {
  const out: Unit[] = [];
  for (const c of word) {
    if (MARK.test(c) && out.length > 0) out[out.length - 1].text += c;
    else out.push({ text: c, letter: SKIP.test(c) || MARK.test(c) ? null : name(c) });
  }
  return out;
}

function ruled(marked: string): { letter: string; rule: string | null }[] {
  const out: { letter: string; rule: string | null }[] = [];
  let rule: string | null = null;
  for (let i = 0; i < marked.length; ) {
    if (marked[i] === "<") {
      const end = marked.indexOf(">", i);
      if (end < 0) return [];
      rule = marked.slice(i, end).match(/class=["']?([a-z_-]+)/)?.[1] ?? null;
      i = end + 1;
      continue;
    }
    const c = marked[i++];
    if (!MARK.test(c) && !SKIP.test(c)) out.push({ letter: name(c), rule: rule ? (RULES[rule] ?? null) : null });
  }
  return out;
}

/* `word` in the Hafs font's spelling, with the rules marked on `marked`. The letters are never changed, only wrapped. */
export function withRules(word: string, marked: string | null | undefined): string {
  if (!marked || !marked.includes("<")) return word;
  const us = units(word);
  const rs = ruled(marked);
  const got: (string | null)[] = us.map(() => null);
  let r = 0;
  for (let u = 0; u < us.length; u++) {
    const { letter } = us[u];
    if (letter === null) continue;
    /* "huda" with its pronoun: the Hafs spelling keeps a ya under the dagger alif, the other writes only the alif. */
    if (letter === "\u064A" && us[u + 1]?.letter === DAGGER && rs[r]?.letter === DAGGER) {
      got[u] = rs[r].rule;
      continue;
    }
    if (rs[r]?.letter !== letter) return word;
    got[u] = rs[r++].rule;
  }
  if (r !== rs.length) return word;
  let out = "";
  for (let u = 0; u < us.length; u++) {
    const x = got[u];
    if (x && got[u - 1] !== x) out += `{${x}`;
    out += us[u].text;
    if (x && got[u + 1] !== x) out += "}";
  }
  return out;
}

export type RawMushafWord = { line_number: number; text_qpc_hafs: string; text_uthmani_tajweed?: string | null; char_type_name: string };

/* One page's 15 lines; an empty string is a line the surah title or basmala takes. */
export function pageLines(words: RawMushafWord[]): string[] {
  const lines: string[][] = Array.from({ length: 15 }, () => []);
  for (const w of words) {
    const at = lines[w.line_number - 1];
    if (!at) throw new Error(`line ${w.line_number}`);
    at.push(w.char_type_name === "end" ? w.text_qpc_hafs : withRules(w.text_qpc_hafs, w.text_uthmani_tajweed));
  }
  return lines.map((l) => l.join("|"));
}
