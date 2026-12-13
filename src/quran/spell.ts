import { SURAHS } from "./tanzil";
import { THEMES } from "./themes";

/*
  "Did you mean" for the search (the owner, 13 Dec 2026). The words the search
  understands (topic keywords, surah names) are the dictionary; a typed word
  that is not in it is swapped for the closest word that is, one or two edits
  away (a swapped pair of letters counts as one). The home screen only offers
  the correction when it finds something the typed words did not.
*/

/* Plain lowercase words, so a correction reads as the person would write it. */
const normalizeLatin = (s: string) =>
  s
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

let vocab: Set<string> | null = null;
let byLength: Map<number, string[]> | null = null;

function words(): { set: Set<string>; byLen: Map<number, string[]> } {
  if (vocab && byLength) return { set: vocab, byLen: byLength };
  const set = new Set<string>();
  const add = (s: string) => normalizeLatin(s).split(" ").forEach((w) => w.length > 0 && set.add(w));
  for (const t of THEMES) {
    add(t.label);
    t.keywords.forEach(add);
  }
  for (const s of SURAHS) {
    add(s.en);
    add(s.meaning);
  }
  ["i", "feel", "feeling", "verses", "ayahs", "ayah", "about", "quran", "surah", "what", "says", "when", "help", "with", "for", "the", "and", "of", "to", "my", "me"].forEach(add);
  const byLen = new Map<number, string[]>();
  for (const w of set) {
    const list = byLen.get(w.length) ?? [];
    list.push(w);
    byLen.set(w.length, list);
  }
  vocab = set;
  byLength = byLen;
  return { set, byLen };
}

/* Edit distance with adjacent swaps, stopping early once it passes `max`. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i++) rows.push([i]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let best = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, rows[i - 2][j - 2] + 1);
      rows[i][j] = d;
      if (d < best) best = d;
    }
    if (best > max) return max + 1;
  }
  return rows[a.length][b.length];
}

/* The query with misspelled words fixed, or null when nothing needed fixing. */
export function correct(raw: string): string | null {
  if (/\d|[؀-ۿ]/.test(raw)) return null;
  const typed = normalizeLatin(raw).split(" ").filter(Boolean);
  if (typed.length === 0) return null;
  const { set, byLen } = words();
  let changed = false;
  const out = typed.map((w) => {
    if (w.length < 4 || set.has(w)) return w;
    const max = w.length >= 7 ? 2 : 1;
    let best: string | null = null;
    let bestD = max + 1;
    for (let len = w.length - max; len <= w.length + max; len++) {
      for (const v of byLen.get(len) ?? []) {
        const d = distance(w, v, Math.min(max, bestD));
        if (d < bestD) {
          bestD = d;
          best = v;
        }
      }
    }
    if (best === null) return w;
    changed = true;
    return best;
  });
  return changed ? out.join(" ") : null;
}
