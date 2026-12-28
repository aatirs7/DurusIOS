import { endOf, playRecitation, fileTimes, timesFor, type Cut, type RecitationExtras, type WholeSurah } from "@/lib/recitation";
import { canPlayWordAudio } from "@/lib/wordAudio";
import { usePrefs } from "@/state/prefs";

import { localAudio, localSurah } from "./offlineAudio";
import type { QfAyah, QfChapter } from "./qf";
import { isCut, standInFor } from "./reciters";
import { ayahAudioUrl, loadChapter, quranApiConfigured, surahAudio } from "./remote";
import { spokenUrl, spokenVoice, spokenVoices } from "./spoken";
import { SURAHS } from "./tanzil";
import { ayahForDisplay } from "./text";

/*
  Where a surah's recitation comes from, for the reader and the mushaf alike:
  the surah's one recording when there is one, its ayahs' own files otherwise,
  each the downloaded copy before the streamed one, with the times of its words.
*/

export const canListen = () => canPlayWordAudio() && quranApiConfigured();

/* Al-Faatiha's 1:1 is the basmala itself, and At-Tawbah has none. */
const opens = (surah: number) => surah !== 1 && surah !== 9;
/* Longest to wait for a surah's records before asking for the one ayah. */
const RECORDS_WAIT_MS = 1500;

/* The last few surahs' records, so word times are at hand the moment an ayah starts. */
const records = new Map<string, QfChapter>();
async function recordsOf(surah: number, translationId: number, reciterId: number): Promise<QfChapter | null> {
  const k = `${surah}/${translationId}/${reciterId}`;
  const hit = records.get(k);
  if (hit) return hit;
  const c = await loadChapter(surah, translationId, reciterId).catch(() => null);
  if (!c || c.reciterId !== reciterId) return null;
  records.set(k, c);
  if (records.size > 4) records.delete(records.keys().next().value as string);
  return c;
}

/*
  The translation spoken after each ayah, when the listener chose it (owner,
  28 Dec). `on` is whether there is a voice for it now; with one, the surah
  goes ayah by ayah, since nothing can be said in the middle of one recording.
*/
function aloud(surah: number): { on: Promise<boolean>; after: (ayah: number) => Promise<string | null> } | null {
  const id = usePrefs.getState().spoken;
  if (!id) return null;
  const voice = spokenVoice(id);
  return {
    on: voice.then((v) => v !== null),
    after: async (ayah) => {
      const v = await voice;
      return v && spokenUrl(v, surah, ayah);
    },
  };
}

/* Asked for ahead of time, so Listen starts at once; the basmala is 1:1. */
export function prepareListen(surah: number, translationId: number, reciterId: number): void {
  if (!canListen()) return;
  if (usePrefs.getState().spoken) void spokenVoices();
  if (!localSurah(reciterId, surah)) void surahAudio(surah, reciterId);
  if (opens(surah) && isCut(reciterId)) {
    if (!localSurah(reciterId, 1)) void surahAudio(1, reciterId);
    return;
  }
  void recordsOf(surah, translationId, reciterId);
  if (opens(surah)) void recordsOf(1, translationId, reciterId);
}

const recordingOf = async (surah: number, reciterId: number) => localSurah(reciterId, surah) ?? (await surahAudio(surah, reciterId));

/* An ayah missing in the chosen voice, said by another: the last resort (owner, 17 Dec). */
export const standIn = (key: string, reciterId: number) => ayahAudioUrl(key, standInFor(reciterId));

/* One ayah out of the surah's recording, for a voice, or an ayah, that has no file of its own. */
export async function ayahCut(surah: number, ayah: number, reciterId: number): Promise<(Cut & { words: number[] }) | null> {
  const w = await recordingOf(surah, reciterId);
  if (!w || ayah > w.starts.length || (ayah > 1 && !w.seek)) return null;
  return { url: w.url, fromMs: w.starts[ayah - 1], toMs: endOf(ayah < w.starts.length ? w.starts[ayah] : Infinity, w.words?.[ayah - 1]), words: w.words?.[ayah - 1] ?? [] };
}
export function listenToAyah(surah: number, ayah: number, reciterId: number): void {
  const words = ayahForDisplay(SURAHS[surah - 1].start + ayah - 1).split(" ").length;
  const spoken = aloud(surah);
  let cut: number[] = [];
  const source = async () => {
    const c = spoken && (await spoken.on) ? await ayahCut(surah, ayah, reciterId) : null;
    cut = timesFor(c?.words, words);
    return c ?? standIn(`${surah}:${ayah}`, reciterId);
  };
  playRecitation("ayah", surah, ayah, ayah, source, {
    only: true,
    words: () => cut,
    after: spoken?.after,
    whole: async () => {
      if (spoken && (await spoken.on)) return null;
      const w = await recordingOf(surah, reciterId);
      return w && { ...w, words: w.words?.map((t, i) => (i === ayah - 1 ? timesFor(t, words) : t)) };
    },
  });
}

/*
  One ayah, once: the speaker in the long-press card, and today's ayah. (The
  play button under each ayah of the reader goes on to the next.) Its own file in the chosen
  voice, the downloaded copy first; out of the surah's recording for a voice
  that has no file for it; another voice only when the chosen one has none.
  `audio` is the ayah's file when the page already holds it (null: it has
  none); `page` is for the reader, whose words are the page's own.
*/
export function hearAyah(surah: number, ayah: number, p: { translationId: number; reciterId: number; audio?: QfAyah["audio"]; page?: boolean }): void {
  const { translationId, reciterId, page } = p;
  const record = records.get(`${surah}/${translationId}/${reciterId}`);
  let audio = p.audio !== undefined ? p.audio : record ? (record.ayahs[ayah - 1]?.audio ?? null) : undefined;
  if (isCut(reciterId) || audio === null) return listenToAyah(surah, ayah, reciterId);
  const key = `${surah}:${ayah}`;
  const words = ayahForDisplay(SURAHS[surah - 1].start + ayah - 1).split(" ").length;
  const fit = (t: number[] | null | undefined) => (page ? timesFor(t, words) : (t ?? []));
  const kept = localSurah(reciterId, surah);
  const spoken = aloud(surah);
  let cut: number[] | null = null;
  playRecitation(
    "ayah",
    surah,
    ayah,
    ayah,
    async () => {
      /* On the phone already, as part of the surah. */
      if (kept?.seek && spoken && (await spoken.on)) {
        const c = await ayahCut(surah, ayah, reciterId);
        cut = fit(c?.words);
        if (c) return c;
        cut = null;
      }
      if (audio === undefined) {
        await Promise.race([recordsOf(surah, translationId, reciterId), new Promise((r) => setTimeout(r, RECORDS_WAIT_MS))]);
        audio = records.get(`${surah}/${translationId}/${reciterId}`)?.ayahs[ayah - 1]?.audio ?? undefined;
      }
      const url = audio?.url ?? (await ayahAudioUrl(key, reciterId));
      return url ? (localAudio(reciterId, key, url) ?? url) : standIn(key, reciterId);
    },
    {
      words: () => cut ?? fit(fileTimes(audio?.segments)),
      after: spoken?.after,
      ...(kept?.seek ? { whole: async () => (spoken && (await spoken.on) ? null : { ...kept, words: kept.words?.map((t, i) => (i === ayah - 1 ? fit(t) : t)) }) } : {}),
    },
  );
}

/*
  Plays `from` to `to` of a surah: on to the end ("surah") or over and over
  ("loop"). The basmala plays first when a surah is begun from its ayah 1,
  since no other surah's recording has it; not when ayah 1's own play button
  was tapped (`bare`).
*/
export function listen(mode: "surah" | "loop", surah: number, from: number, to: number, p: { translationId: number; reciterId: number; bare?: boolean; onDone?: () => void }): void {
  const { translationId, reciterId, onDone } = p;
  const start = SURAHS[surah - 1].start;
  const audioOf = (s: number, a: number) => records.get(`${s}/${translationId}/${reciterId}`)?.ayahs[a - 1]?.audio ?? null;
  const fileOf = async (s: number, a: number) => {
    await Promise.race([recordsOf(s, translationId, reciterId), new Promise((r) => setTimeout(r, RECORDS_WAIT_MS))]);
    const key = `${s}:${a}`;
    const url = audioOf(s, a)?.url ?? (await ayahAudioUrl(key, reciterId));
    return url ? (localAudio(reciterId, key, url) ?? url) : standIn(key, reciterId);
  };
  /* How many words an ayah has on the page, to match the recitation's. */
  const count = (a: number) => ayahForDisplay(a === 0 ? 0 : start + a - 1).split(" ").length;
  const spoken = aloud(surah);
  const whole = async (): Promise<WholeSurah | null> => {
    if (spoken && (await spoken.on)) return null;
    const w = await recordingOf(surah, reciterId);
    return w && { ...w, words: w.words?.map((t, i) => timesFor(t, count(i + 1))) };
  };
  const cut = isCut(reciterId);
  let basmala: number[] = [];
  /* An ayah out of the surah's recording, with a translation to be said after it: for a voice with no files of its own, or a surah kept on the phone. */
  const parts = new Map<number, number[]>();
  const partOf = async (a: number) => {
    if (!spoken || !(cut || localSurah(reciterId, surah)?.seek) || !(await spoken.on)) return null;
    const c = await ayahCut(surah, a, reciterId);
    if (c) parts.set(a, timesFor(c.words, count(a)));
    return c;
  };
  const extras: RecitationExtras = {
    only: cut,
    after: spoken?.after,
    words: (a) => (parts.has(a) ? parts.get(a) : cut ? (a === 0 ? timesFor(basmala, count(0)) : []) : timesFor(fileTimes((a === 0 ? audioOf(1, 1) : audioOf(surah, a))?.segments), count(a))),
    onDone,
    ...(cut || mode === "surah" || to > from || localSurah(reciterId, surah)?.seek ? { whole } : {}),
    ...(mode === "surah" && from === 1 && !p.bare && opens(surah) ? {
          intro: async () => {
            if (!cut) return fileOf(1, 1);
            const c = await ayahCut(1, 1, reciterId);
            basmala = c?.words ?? [];
            return c;
          },
        }
      : {}),
  };
  playRecitation(mode, surah, from, to, async (a) => (await partOf(a)) ?? (!cut ? fileOf(surah, a) : !(spoken && (await spoken.on)) && (await recordingOf(surah, reciterId)) ? null : standIn(`${surah}:${a}`, reciterId)), extras);
}
