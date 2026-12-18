import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { FREE_BASMALA, ayahList, ayahWordCount, givesPartialCredit, revealedAyahs, sinceStart } from "@/quran/memoTest";
import { SURAHS } from "@/quran/tanzil";
import { statusNow, useQuranStatus } from "@/state/quranStatus";

import type { Passage } from "./engine";
import type { Mark } from "./marks";
import { useRecite } from "./useRecite";

/*
  Reciting along on a page of the Quran (the reader and the mushaf): the word
  you are on is lit, what to check stays marked until Done, and with the page
  hidden (Reveal) words appear as they are said. Start at any ayah after the
  one it opened at; only what you say appears, and skipping ahead is not
  followed: it waits where you were (Next ayah shows what comes next). Ayahs said with the page
  hidden and no slip are marked memorized when it ends (owner, 17 Dec).
*/

/* Ayahs shown on asking while the page was hidden, by "surah:ayah". */
export type Peeked = Readonly<Record<string, true>>;

/*
  The ayah to show someone who is stuck (a friend's ask, 17 Dec): the one they
  are part way through, else the one after it; asked again, the one after that.
*/
export function nextToShow(p: Passage, heard: Record<string, number>, peeked: Peeked): number | null {
  const first = SURAHS[p.surah - 1].start;
  const said = (a: number) => heard[`${p.surah}:${a}`] ?? 0;
  let at = p.fromAyah;
  for (let a = p.toAyah; a >= p.fromAyah; a--)
    if (said(a) > 0) {
      at = said(a) >= ayahWordCount(first + a - 1) ? a + 1 : a;
      break;
    }
  while (at <= p.toAyah && peeked[`${p.surah}:${at}`]) at++;
  return at <= p.toAyah ? at : null;
}

/* Marks them; returns the ayahs of the surah that count. */
export function creditRevealed(surah: number, at: { heard: Record<string, number>; marks: Mark[] }, blind: ReadonlySet<number> | null, peeked: Peeked = {}): { ayahs: number[]; fresh: boolean } {
  const { start, ayahs } = SURAHS[surah - 1];
  const st = useQuranStatus.getState();
  const { memorized } = statusNow();
  const known = new Set(Array.from({ length: ayahs }, (_, i) => i + 1).filter((a) => memorized[start + a - 1] === 1));
  const clean = revealedAyahs(surah, at.heard, at.marks, blind, known, peeked);
  if (clean.length === 0) return { ayahs: [], fresh: false };
  /* Al-Faatiha's basmala goes with the ayah after it, as in the test. */
  const all = surah === FREE_BASMALA && clean.includes(2) && !clean.includes(1) ? [1, ...clean] : clean;
  const indexes = all.map((a) => start + a - 1);
  st.markPassed(indexes);
  st.setAyahs(indexes, "memorized", true);
  return { ayahs: all, fresh: all.some((a) => !known.has(a)) };
}

/* How it went. `whole`: every ayah of the passage said through with nothing to check. `fresh`: ayahs newly marked memorized. `unseen`: the words were hidden throughout. */
export type AlongResult = { credited: number[]; fresh: boolean; toCheck: number; vowels: number; whole: boolean; said: boolean; unseen: boolean };

/* What the bar says once it ends; null when there is nothing to say. */
export function alongLine(credited: number[], toCheck: number, short: boolean, vowels = 0, looked = 0): string | null {
  const check = [toCheck > 0 ? `${toCheck} to check` : "", vowels > 0 ? `${vowels} ${vowels === 1 ? "sound" : "sounds"} to check` : ""].filter(Boolean).join(", ");
  if (credited.length > 0) {
    const list = ayahList(credited);
    return `${list[0].toUpperCase()}${list.slice(1)} memorized${check && `, ${check}`}`;
  }
  return check ? `${check}, marked in the page` : looked > 0 ? `You looked at ${looked} ${looked === 1 ? "ayah" : "ayahs"}, so ${looked === 1 ? "it is" : "they are"} not marked` : short ? "Recite the whole surah to mark it" : null;
}

const END_MS = 1500;
const MOVE_MS = 600;

/* `next`: where to go on from a surah said to its end; without it, reciting ends there. */
export function useAlong(hidden = false, next?: (p: Passage) => Passage | null) {
  const [passage, setPassage] = useState<Passage | null>(null);
  const [hide, setHide] = useState(hidden);
  const [ending, setEnding] = useState(false);
  const [line, setLine] = useState<string | null>(null);
  const [result, setResult] = useState<AlongResult | null>(null);
  /* Hidden, it waits at the ayah owed instead of following a jump ahead. */
  const raw = useRecite(passage, { said: true, wait: hide });
  const { phase, start: listen, stop: halt, latest } = raw;
  /* Kept after it ends, for the marks that stay on the page. */
  const [surah, setSurah] = useState(1);
  const shownMarks = useMemo(() => sinceStart(surah, raw.heard, raw.marks).filter((m) => m.confirmed), [surah, raw.heard, raw.marks]);
  const r = { ...raw, shownMarks };
  const at = useRef<Passage | null>(null);
  at.current = passage;
  /* Surahs said before this one in the same recitation (the mushaf). */
  const [past, setPast] = useState<{ heard: Record<string, number>; marks: Mark[]; credited: number }>({ heard: {}, marks: [], credited: 0 });
  const pastRef = useRef(past);
  pastRef.current = past;
  const nextRef = useRef(next);
  nextRef.current = next;
  /* Ayahs looked at with Next ayah; they show, and never count. */
  const [peeked, setPeeked] = useState<Peeked>({});
  const peekedRef = useRef(peeked);
  const keepPeeked = useCallback((x: Peeked) => {
    peekedRef.current = x;
    setPeeked(x);
  }, []);
  /* The last one looked at, so the page can go to it. */
  const [looking, setLooking] = useState<{ surah: number; ayah: number } | null>(null);
  /* Ayahs hidden until said: null while the page has been hidden all along. */
  const blind = useRef<Set<number> | null>(null);

  useEffect(() => {
    if (passage && phase === "idle") void listen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passage]);
  useEffect(() => {
    if (phase === "denied" || phase === "error") setPassage(null);
  }, [phase]);

  const start = useCallback((p: Passage, hidden: boolean) => {
    setLine(null);
    setResult(null);
    setPast({ heard: {}, marks: [], credited: 0 });
    keepPeeked({});
    setLooking(null);
    setHide(hidden);
    setEnding(false);
    blind.current = hidden ? null : new Set();
    setSurah(p.surah);
    setPassage(p);
  }, [keepPeeked]);

  const peek = useCallback(() => {
    const p = at.current;
    if (!p) return;
    const ayah = nextToShow(p, latest().heard, peekedRef.current);
    if (ayah === null) return;
    keepPeeked({ ...peekedRef.current, [`${p.surah}:${ayah}`]: true });
    setLooking({ surah: p.surah, ayah });
  }, [latest, keepPeeked]);

  /* Shown part way: only the ayahs already said by then were said without looking. */
  const toggleHide = useCallback(() => {
    const p = at.current;
    const { heard } = latest();
    if (p && Object.keys(heard).length === 0) blind.current = blind.current === null ? new Set() : null;
    else if (p && blind.current === null) {
      const { start: s0, ayahs } = SURAHS[p.surah - 1];
      blind.current = new Set(Array.from({ length: ayahs }, (_, i) => i + 1).filter((a) => (heard[`${p.surah}:${a}`] ?? 0) >= ayahWordCount(s0 + a - 1)));
    }
    setHide((h) => !h);
  }, [latest]);

  const stalledRef = useRef(raw.stalled);
  stalledRef.current = raw.stalled;
  const stopping = useRef(false);
  const stop = useCallback(async () => {
    const p = at.current;
    if (!p || stopping.current) return;
    stopping.current = true;
    setEnding(true);
    /* The engine settles what it was still unsure of as it stops. */
    const ok = await halt();
    stopping.current = false;
    if (at.current !== p) return;
    const end = latest();
    const said = Object.keys(end.heard).length > 0;
    /* Not settled (the engine failed or never answered): nothing is marked memorized. */
    const { ayahs: credited, fresh } = ok === false ? { ayahs: [], fresh: false } : creditRevealed(p.surah, end, blind.current, peekedRef.current);
    const shown = sinceStart(p.surah, end.heard, end.marks).filter((m) => m.confirmed);
    /* A vowel or letter to check is a hint of its own: it never counts against memory. */
    const vowels = shown.filter((m) => m.kind === "tajweed").length;
    const toCheck = shown.length - vowels;
    const first = SURAHS[p.surah - 1].start;
    const looked = Object.keys(peekedRef.current).filter((k) => k.startsWith(`${p.surah}:`)).length;
    let whole = toCheck === 0;
    for (let a = p.fromAyah; whole && a <= p.toAyah; a++) whole = (end.heard[`${p.surah}:${a}`] ?? 0) >= ayahWordCount(first + a - 1);
    setResult({ credited, fresh, toCheck, vowels, whole, said, unseen: blind.current === null && looked === 0 });
    const before = pastRef.current;
    const oldVowels = before.marks.filter((m) => m.kind === "tajweed").length;
    const all = toCheck + before.marks.length - oldVowels;
    if (before.credited > 0) setLine(`${before.credited + credited.length} ayahs memorized${all > 0 ? `, ${all} to check` : ""}${vowels + oldVowels > 0 ? `, ${vowels + oldVowels} ${vowels + oldVowels === 1 ? "sound" : "sounds"} to check` : ""}`);
    /* Ended by itself with nothing else to say: say that, so it is not taken for a tap on Stop. */
    else setLine(alongLine(credited, all, said && blind.current === null && !givesPartialCredit(p.surah), vowels + oldVowels, looked) ?? stalledRef.current);
    setEnding(false);
    setPassage(null);
  }, [halt, latest]);

  /* On to another surah without ending. */
  const move = useCallback(
    async (to: Passage) => {
      const p = at.current;
      if (!p || stopping.current) return;
      stopping.current = true;
      const ok = await halt();
      stopping.current = false;
      if (at.current !== p) return;
      const end = latest();
      const { ayahs } = ok === false ? { ayahs: [] } : creditRevealed(p.surah, end, blind.current, peekedRef.current);
      setPast((x) => ({ heard: { ...x.heard, ...end.heard }, marks: [...x.marks, ...sinceStart(p.surah, end.heard, end.marks).filter((m) => m.confirmed)], credited: x.credited + ayahs.length }));
      /* Shown part way: nothing in the new surah was unseen. */
      if (blind.current) blind.current = new Set();
      setSurah(to.surah);
      setPassage(to);
    },
    [halt, latest],
  );

  /* Left without Stop (another surah, or the page closed): what was said still counts. */
  const leave = useCallback(() => {
    const p = at.current;
    at.current = null;
    /* Judged once the engine has settled what it was unsure of; a new start has its own record. */
    const end = latest();
    const seen = blind.current;
    const shown = peekedRef.current;
    void halt().then((ok) => ok !== false && p && creditRevealed(p.surah, end, seen, shown));
    setPassage(null);
    setEnding(false);
    setLine(null);
  }, [halt, latest]);

  /* Said to the surah's last word: it ends by itself. */
  const done = !!passage && (r.heard[`${passage.surah}:${passage.toAyah}`] ?? 0) >= ayahWordCount(SURAHS[passage.surah - 1].start + passage.toAyah - 1);
  useEffect(() => {
    if (!done) return;
    const to = passage && nextRef.current?.(passage);
    const id = setTimeout(() => void (to ? move(to) : stop()), to ? MOVE_MS : END_MS);
    return () => clearTimeout(id);
  }, [done, stop, move, passage]);

  /* Listening stopped by itself (src/recite/watchdog.ts): end as on Stop, so what was said is still judged and kept. */
  useEffect(() => {
    if (raw.stalled && passage) void stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw.stalled]);

  /* What shows: the words said, and all of an ayah looked at. */
  const seen = useMemo(() => {
    const keys = Object.keys(peeked);
    return keys.length === 0 ? raw.heard : { ...raw.heard, ...Object.fromEntries(keys.map((k) => [k, 999])) };
  }, [raw.heard, peeked]);

  return {
    r,
    seen,
    peek,
    looking,
    passage,
    on: passage !== null,
    ending,
    hide,
    /* After it ends: the marks stay on the page until Done. */
    review: line !== null && passage === null,
    line,
    result,
    past,
    start,
    stop,
    move,
    leave,
    toggleHide,
    clear: useCallback(() => setLine(null), []),
  };
}
