import { ayahForDisplay, refOf, surahForDisplay } from "./text";
import { PAGE_STARTS, SURAHS, TOTAL_AYAHS } from "./tanzil";

/* Pages of the Madani mushaf (604), by the global index of each page's first ayah (Tanzil). */
export const PAGE_START_SET: ReadonlySet<number> = new Set(PAGE_STARTS);

/* The page (1 to 604) a global ayah index is on. */
export function pageOf(g: number): number {
  let lo = 0;
  let hi = PAGE_STARTS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (PAGE_STARTS[mid] <= g) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

export const PAGES = PAGE_STARTS.length;

/* A page's first global ayah index and the one after its last. */
export function pageRange(p: number): [number, number] {
  return [PAGE_STARTS[p - 1], p < PAGE_STARTS.length ? PAGE_STARTS[p] : TOTAL_AYAHS];
}

export type PagePiece =
  | { kind: "surah"; surah: number; basmala: string | null }
  | { kind: "ayah"; index: number; surah: number; ayah: number; text: string };

/*
  What a mushaf page holds, in order: a surah's title (and basmala) where it
  begins, then its ayahs, Tanzil text exactly as the reader shows it. Right
  page breaks; the line breaks are not the printed 15 lines.
*/
export function pageContent(p: number): PagePiece[] {
  const [from, to] = pageRange(p);
  const out: PagePiece[] = [];
  for (let g = from; g < to; g++) {
    const { surah, ayah } = refOf(g);
    if (ayah === 1) out.push({ kind: "surah", surah, basmala: surahForDisplay(surah).basmala });
    out.push({ kind: "ayah", index: g, surah, ayah, text: ayahForDisplay(g) });
  }
  return out;
}

/* What is on a page, in English, for its shared picture (owner, 17 Dec): "Surah Al-Baqara" and "Ayahs 6 to 16"; with several surahs, each one's ayahs after its name. */
export function pageTitle(page: number): { name: string; ayahs: string } {
  const [first, end] = pageRange(page);
  const parts = SURAHS.filter((s) => s.start < end && s.start + s.ayahs > first).map((s) => {
    const from = Math.max(1, first - s.start + 1);
    const to = Math.min(s.ayahs, end - s.start);
    return { name: s.en, range: from === to ? `${from}` : `${from} to ${to}`, one: from === to };
  });
  if (parts.length === 1) return { name: `Surah ${parts[0].name}`, ayahs: `${parts[0].one ? "Ayah" : "Ayahs"} ${parts[0].range}` };
  const names = parts.map((p) => p.name);
  return { name: `Surahs ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`, ayahs: parts.map((p) => `${p.name} ${p.range}`).join(", ") };
}
