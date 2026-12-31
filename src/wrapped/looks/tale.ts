import { canShowGloss, WORDS } from "@/data/wordsContent";
import { arabicLine } from "@/lib/arabicLine";
import { reciterName } from "@/quran/reciters";
import { loadVerseTranslations, quranApiConfigured } from "@/quran/remote";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, globalIndex, refOf, surahForDisplay } from "@/quran/text";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";
import { useTimeSpent } from "@/state/timeSpent";
import { useWordsKnown } from "@/state/wordsKnown";

import { YEAR, timeWords } from "../figures";
import { longDay } from "../say";

/*
  What the wrapped says (owner, 31 Dec: "just rethink it"). Each page is one
  thing the person really did, shown: the surah's name, the ayah itself, the
  words with their meanings. No percentages, no good deeds, no counting of
  worship, no zero. A page with nothing behind it is either something to begin
  with or not there, so a light year is a shorter story and never an empty one.

  The same story in every look.
*/
export type PageId = "open" | "surah" | "time" | "heart" | "saved" | "words" | "next" | "share";
export type Page = {
  id: PageId;
  /* Arabic above the title: a surah's name, large, or ayahs. */
  name?: string;
  ayahs?: string[];
  number?: string;
  title?: string;
  lines: string[];
  words?: { arabic: string; english: string }[];
};

export type Raw = {
  readLog: Record<string, number[]>;
  spent: Record<string, { read: number; listen: number; recite: number }>;
  passedAt: Record<number, number>;
  bookmarkAt: Record<number, number>;
  reciter: string;
  words: { arabic: string; english: string }[];
  /* The English of ayahs saved, by "2:255". */
  english: Record<string, string>;
};

const dayOf = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const inYear = (day: string) => day.startsWith(`${YEAR}-`);
/* An ayah that fits on a page, large. */
const FITS = 95;
const latest = (at: Record<number, number>) =>
  Object.entries(at)
    .filter(([, ms]) => inYear(dayOf(ms)))
    .sort((a, b) => b[1] - a[1])
    .map(([g, ms]) => ({ g: Number(g), day: dayOf(ms) }));

/* The surah read on the most days, two at least: one long sitting does not decide it. */
function cameBackTo(log: Raw["readLog"]): { surah: number; days: number } | null {
  const days = new Map<number, number>();
  for (const [day, list] of Object.entries(log)) {
    if (!inYear(day)) continue;
    for (const s of new Set(list.map((g) => refOf(g).surah))) days.set(s, (days.get(s) ?? 0) + 1);
  }
  const top = [...days].sort((a, b) => b[1] - a[1])[0];
  return top && top[1] >= 2 ? { surah: top[0], days: top[1] } : null;
}

/* A whole short surah said from memory if there is one, else the latest ayah that fits. */
function byHeart(passedAt: Raw["passedAt"]): { ayahs: string[]; of: string; day: string } | null {
  const said = latest(passedAt);
  const has = new Set(said.map((x) => x.g));
  for (const { g, day } of said) {
    const m = SURAHS[refOf(g).surah - 1];
    if (m.ayahs > 5 || !Array.from({ length: m.ayahs }, (_, k) => m.start + k).every((x) => has.has(x))) continue;
    return { ayahs: surahForDisplay(refOf(g).surah).ayahs, of: m.en, day };
  }
  const one = said.find((x) => ayahForDisplay(x.g).length <= FITS);
  if (!one) return null;
  const r = refOf(one.g);
  return { ayahs: [ayahForDisplay(one.g)], of: `${SURAHS[r.surah - 1].en}, ayah ${r.ayah}`, day: one.day };
}

/* The latest ayah saved that fits, best with its English. */
export function savedAyah(bookmarkAt: Raw["bookmarkAt"]): { g: number; key: string; day: string } | null {
  const x = latest(bookmarkAt).find((b) => ayahForDisplay(b.g).length <= FITS);
  if (!x) return null;
  const r = refOf(x.g);
  return { ...x, key: `${r.surah}:${r.ayah}` };
}

export function taleOf(r: Raw): Page[] {
  const out: Page[] = [];
  const surah = cameBackTo(r.readLog);
  const heart = byHeart(r.passedAt);
  const saved = savedAyah(r.bookmarkAt);
  const spent = Object.entries(r.spent).filter(([d]) => inYear(d));
  const sum = (k: "read" | "listen" | "recite") => spent.reduce((n, [, d]) => n + d[k], 0);
  const [read, listen, recite] = [sum("read"), sum("listen"), sum("recite")];
  const minutes = Math.floor((read + listen + recite) / 60);
  const light = !surah && !heart && !saved && minutes < 10;

  out.push(
    light
      ? { id: "open", title: "Durus is here", lines: ["It launched on December 16.", "Thank you for trying it so early."] }
      : { id: "open", title: "Your first weeks\nwith Durus", lines: ["Durus launched on December 16.", "Here’s your look back."] },
  );
  if (surah) {
    const m = SURAHS[surah.surah - 1];
    out.push({ id: "surah", name: arabicLine(m.ar), title: `You kept coming back to ${m.en}`, lines: [`You read it on ${surah.days} different days.`] });
  } else {
    out.push({ id: "surah", name: arabicLine(SURAHS[0].ar), title: `Start with ${SURAHS[0].en}`, lines: ["It’s in every prayer. Tap a word in Durus to see what it means."] });
  }
  if (minutes >= 10) {
    const t = timeWords(minutes);
    const most = Math.max(read, listen, recite);
    out.push({ id: "time", number: `${t.n} ${t.unit}`, title: "with the Quran", lines: [most === listen ? `Mostly listening, to ${r.reciter}.` : most === recite ? "Mostly reciting it out loud." : "Mostly reading."] });
  }
  if (heart) out.push({ id: "heart", ayahs: heart.ayahs, title: "You know this\nby heart", lines: [`${heart.of}, ${longDay(heart.day)}`] });
  else out.push({ id: "heart", ayahs: surahForDisplay(112).ayahs, title: "Four short ayahs", lines: [`${SURAHS[111].en} is a good one to learn by heart first.`] });
  if (saved) {
    const english = r.english[saved.key];
    const on = longDay(saved.day);
    if (english && english.length <= 130) out.push({ id: "saved", ayahs: [ayahForDisplay(saved.g)], lines: [english, `Saved on ${on}`] });
    else out.push({ id: "saved", ayahs: [ayahForDisplay(saved.g)], title: "You saved this ayah", lines: [`Saved on ${on}`] });
  }
  if (r.words.length >= 3) out.push({ id: "words", title: "You understand these now", words: r.words.slice(0, 6), lines: ["Listen for them the next time you pray."] });
  out.push({ id: "next", title: "What’s next for you?", lines: [] });
  out.push({ id: "share", title: "See you in 2027", lines: [light ? "Come back whenever you like." : "Thank you for being here early."] });
  return out;
}

export const NEXT = [
  { wish: "Memorizing", label: "Learn a surah by heart" },
  { wish: "Arabic words", label: "Understand more words" },
  { wish: "Reading", label: "Read a little every day" },
] as const;

/* Words known that say something by themselves, the most frequent first. */
function knownWords(): { arabic: string; english: string }[] {
  const known = new Set(useWordsKnown.getState().known);
  return [...WORDS.lemmas]
    .filter((l) => known.has(l.cardId) && canShowGloss(l.gloss))
    .sort((a, b) => b.freq - a.freq)
    .map((l) => ({ arabic: l.face, english: l.gloss?.text ?? "" }))
    /* Not the little joining words, whose meaning needs a sentence. */
    .filter((w) => w.english.length >= 4 && w.english.length <= 14 && !/^(that|those|this|from|with|which|when|then|indeed|except|upon|what|they|them|have|were|whom|into|like|over)\b/i.test(w.english));
}

export function myRaw(): Raw {
  const p = usePrefs.getState();
  return {
    readLog: p.readLog ?? {},
    spent: useTimeSpent.getState().days,
    passedAt: useQuranStatus.getState().passedAt ?? {},
    bookmarkAt: Object.fromEntries(Object.entries(p.bookmarkAt ?? {}).filter(([g]) => p.bookmarks.includes(Number(g)))),
    reciter: reciterName(p.reciterId ?? 7),
    words: knownWords(),
    english: {},
  };
}
/* The same with the saved ayah's English, which is kept on the phone or fetched. */
export async function myTale(): Promise<Page[]> {
  const raw = myRaw();
  const saved = savedAyah(raw.bookmarkAt);
  if (saved && quranApiConfigured()) {
    const none = new Promise<Record<string, string>>((r) => setTimeout(() => r({}), 1500));
    raw.english = await Promise.race([loadVerseTranslations([saved.key], usePrefs.getState().translationId ?? 20).catch(() => ({})), none]);
  }
  return taleOf(raw);
}
export const lightTale = () => taleOf({ readLog: {}, spent: {}, passedAt: {}, bookmarkAt: {}, reciter: "", words: [], english: {} });
/* A full one, for the preview: every page, whatever this phone holds. Sample numbers. */
export function sampleTale(): Page[] {
  const days = ["18", "20", "21", "23", "26", "28"].map((d) => `${YEAR}-12-${d}`);
  const mulk = globalIndex(67, 1);
  const at = (d: string) => new Date(`${YEAR}-12-${d}T12:00:00`).getTime();
  return taleOf({
    readLog: Object.fromEntries(days.map((d) => [d, [mulk, mulk + 1]])),
    spent: { [days[0]]: { read: 3600, listen: 7400, recite: 300 } },
    passedAt: Object.fromEntries([1, 2, 3, 4].map((a) => [globalIndex(112, a), at("22")])),
    bookmarkAt: { [globalIndex(94, 6)]: at("20") },
    reciter: reciterName(7),
    words: knownWords().length >= 3 ? knownWords() : [],
    english: { "94:6": "Indeed, with hardship comes ease." },
  });
}
