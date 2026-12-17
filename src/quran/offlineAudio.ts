import { Directory, File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";

import { RESYNC_MS, type QfAyah, type QfChapter } from "./qf";
import { RECITERS, reciterName } from "./reciters";
import { SURAHS } from "./tanzil";
import { chapterFromDisk, fetchSurahAudio, onChapterRefreshed, type SurahAudio } from "./remote";

/*
  Recitation for offline listening: recordings the learner chooses to
  download, kept on the phone with no time limit.

  Each surah is its whole recording (owner, 17 Dec: "download full
  recordings"; the single-ayah files end mid-echo, so they are heard as
  cuts), with the times of its ayahs and words beside it. Single-ayah files
  are kept only where the recording cannot be started part way (1, 37, 59,
  78) or has none that can be trusted (82). A surah downloaded before this
  keeps its ayah files until its recording has arrived.

  Quran Foundation's conditions (their email of 2026-11-20, 11:40, and the
  FAQ "Can my app let users download recitations for offline listening"):
  - Only when the learner turns it on: asked once (OfflinePrompt), the
    "Offline recitation" switch in Settings, or one surah at a time from its
    title (src/settings/surahDownload.ts; those stay current through
    syncChosenSurahs). With the switch on, every surah downloads
    and stays current automatically (syncOfflineRecitation, each app open).
    Off, nothing is downloaded, and turning it off deletes the files.
  - Kept in the app's own document folder, which no other app can read, and
    never exported or shared.
  - Quran Foundation and the reciter are credited wherever downloads show.
  - Deleted when the learner removes them (per surah, or all), and if Quran
    Foundation asks or access ends (removeAllRecitations).
  - The records stay current: every surah's records re-sync weekly
    (syncAllChapters), and each re-sync is checked here. A verse whose audio
    URL changed is downloaded again and the old file deleted; a verse whose
    recitation was removed is deleted.

  Word clips are cut from these files at play time with the timing segments
  (playClip), never saved separately.

  Layout: Documents/recitations/r<reciter>/s<sss>.mp3 and s<sss>.json for a
  surah, <sss><aaa>.mp3 for an ayah, plus index.json recording which URL each
  file came from and which surahs were chosen.
*/

/* A surah's recording: where it came from ("" when it has none to use), when that was last checked, and whether its ayah files are needed too. */
type Whole = { url: string; at: number; ayahs: boolean };
type Index = { surahs: number[]; files: Record<string, string>; whole?: Record<string, Whole> };
type Progress = { surah: number; done: number; total: number } | null;

const indexes = new Map<number, Index>();
let progress: Progress = null;
type Queue = { surahs: number[]; translationId: number | null; reciterId: number };
let queue: Queue | null = null;
let cancelled = false;
/* Asked for while a stopped run was still ending: started once it has. */
let after: Queue | null = null;
let version = 0;
const listeners = new Set<() => void>();
/*
  Bytes on disk per reciter. Counted once (one pass over the folder), then kept
  current as files arrive and leave, so Settings never walks thousands of files
  while it draws.
*/
const bytesOnDisk = new Map<number, number>();
const addBytes = (reciterId: number, n: number) => {
  const had = bytesOnDisk.get(reciterId);
  if (had !== undefined) bytesOnDisk.set(reciterId, Math.max(0, had + n));
};
const sizeOf = (f: File) => {
  try {
    return f.exists ? (f.size ?? 0) : 0;
  } catch {
    return 0;
  }
};
const emit = () => {
  version += 1;
  for (const f of listeners) f();
};

export const recitationCredit = (id: number) => `Recitation by ${reciterName(id)}, provided by Quran Foundation`;

function dir(reciterId: number): Directory {
  const d = new Directory(Paths.document, "recitations", `r${reciterId}`);
  if (!d.exists) d.create({ idempotent: true, intermediates: true });
  return d;
}

const fileName = (key: string) => {
  const [s, a] = key.split(":").map(Number);
  return `${String(s).padStart(3, "0")}${String(a).padStart(3, "0")}.mp3`;
};
const fileFor = (reciterId: number, key: string) => new File(dir(reciterId), fileName(key));
const indexFile = (reciterId: number) => new File(dir(reciterId), "index.json");

function index(reciterId: number): Index {
  const hit = indexes.get(reciterId);
  if (hit) return hit;
  let ix: Index = { surahs: [], files: {} };
  try {
    const f = indexFile(reciterId);
    if (f.exists) {
      const j = JSON.parse(f.textSync()) as Index;
      if (j && Array.isArray(j.surahs) && j.files) ix = j;
    }
  } catch {
    /* A broken index starts empty; files are re-downloaded on request. */
  }
  indexes.set(reciterId, ix);
  return ix;
}

function save(reciterId: number) {
  try {
    indexFile(reciterId).write(JSON.stringify(index(reciterId)));
  } catch {
    /* Kept in memory until the next write. */
  }
}

function remove(reciterId: number, key: string) {
  try {
    const f = fileFor(reciterId, key);
    if (f.exists) {
      addBytes(reciterId, -sizeOf(f));
      f.delete();
    }
  } catch {
    /* Already gone. */
  }
  delete index(reciterId).files[key];
}

/* The downloaded file for this verse, if it came from this exact URL. */
export function localAudio(reciterId: number, key: string, url: string | null | undefined): string | null {
  if (!url) return null;
  const ix = index(reciterId);
  if (ix.files[key] !== url) return null;
  try {
    const f = fileFor(reciterId, key);
    return f.exists ? f.uri : null;
  } catch {
    return null;
  }
}

async function fetchAyah(reciterId: number, a: QfAyah): Promise<void> {
  const url = a.audio?.url;
  if (!url) return;
  const ix = index(reciterId);
  if (ix.files[a.key] === url && fileFor(reciterId, a.key).exists) return;
  const target = fileFor(reciterId, a.key);
  if (target.exists) {
    addBytes(reciterId, -sizeOf(target));
    target.delete();
  }
  const before = removals(Number(a.key.split(":")[0]));
  await File.downloadFileAsync(url, target, { idempotent: true });
  if (removals(Number(a.key.split(":")[0])) !== before) {
    if (target.exists) target.delete();
    throw new Error("removed");
  }
  addBytes(reciterId, sizeOf(target));
  ix.files[a.key] = url;
}

const pad = (n: number) => String(n).padStart(3, "0");
const wholeFile = (reciterId: number, surah: number) => new File(dir(reciterId), `s${pad(surah)}.mp3`);
const timesFile = (reciterId: number, surah: number) => new File(dir(reciterId), `s${pad(surah)}.json`);
const wholes = new Map<string, SurahAudio>();
/* Moves when the learner removes a surah, or everything, so a recording still arriving then is not kept. */
let removedAll = 0;
const removed = new Map<number, number>();
const removals = (surah: number) => removedAll + (removed.get(surah) ?? 0);

function removeWhole(reciterId: number, surah: number) {
  wholes.delete(`${reciterId}/${surah}`);
  for (const f of [wholeFile(reciterId, surah), timesFile(reciterId, surah)]) {
    try {
      if (f.exists) {
        addBytes(reciterId, -sizeOf(f));
        f.delete();
      }
    } catch {
      /* Already gone. */
    }
  }
  delete index(reciterId).whole?.[surah];
}

/* The surah's recording and its times; false when its ayah files are needed (too). */
async function fetchWhole(reciterId: number, surah: number): Promise<boolean> {
  const ix = index(reciterId);
  const all = (ix.whole ??= {});
  const before = removals(surah);
  const rec = await fetchSurahAudio(surah, reciterId);
  if (removals(surah) !== before) throw new Error("removed");
  const had = all[surah];
  if (!rec) {
    if (had?.url) removeWhole(reciterId, surah);
    all[surah] = { url: "", at: Date.now(), ayahs: true };
    return false;
  }
  const file = wholeFile(reciterId, surah);
  if (had?.url !== rec.url || !file.exists) {
    removeWhole(reciterId, surah);
    await File.downloadFileAsync(rec.url, file, { idempotent: true });
    if (removals(surah) !== before) {
      if (file.exists) file.delete();
      throw new Error("removed");
    }
    addBytes(reciterId, sizeOf(file));
  }
  timesFile(reciterId, surah).write(JSON.stringify(rec));
  wholes.delete(`${reciterId}/${surah}`);
  all[surah] = { url: rec.url, at: Date.now(), ayahs: !rec.seek };
  save(reciterId);
  return rec.seek;
}

/* The downloaded recording of a surah, if there is one. */
export function localSurah(reciterId: number, surah: number): SurahAudio | null {
  if (!index(reciterId).whole?.[surah]?.url) return null;
  const k = `${reciterId}/${surah}`;
  try {
    const file = wholeFile(reciterId, surah);
    if (!file.exists) return null;
    const hit = wholes.get(k) ?? (JSON.parse(timesFile(reciterId, surah).textSync()) as SurahAudio);
    wholes.set(k, hit);
    /* The app's folder can move between updates, so the place is asked for each time. */
    return { ...hit, url: file.uri };
  } catch {
    return null;
  }
}

/* One word inside a downloaded recording, the first time it is said. */
export function localWord(reciterId: number, surah: number, ayah: number, word: number): { uri: string; from: number; to: number } | null {
  const rec = localSurah(reciterId, surah);
  const w = rec?.seek ? rec.words?.[ayah - 1] : undefined;
  if (!rec || !w) return null;
  for (let i = 0; i < w.length; i += 3) if (w[i] === word) return { uri: rec.url, from: w[i + 1], to: w[i + 2] };
  return null;
}

const ayahsHeld = (ix: Index, surah: number) => Object.keys(ix.files).filter((k) => k.startsWith(`${surah}:`)).length;
/* Everything this surah needs is on the phone. */
function complete(ix: Index, surah: number, ayahs: number): boolean {
  const w = ix.whole?.[surah];
  return !!w && (!w.ayahs || ayahsHeld(ix, surah) >= ayahs);
}

async function downloadOne(surah: number, translationId: number | null, reciterId: number) {
  const ix = index(reciterId);
  if (!ix.surahs.includes(surah)) {
    ix.surahs.push(surah);
    /* Before the file arrives: a long one cut off by the app closing is finished on the next open. */
    save(reciterId);
  }
  progress = { surah, done: 0, total: 1 };
  emit();
  if (await fetchWhole(reciterId, surah)) {
    /* The recording does everything the ayah files did. */
    for (const key of Object.keys(ix.files)) if (key.startsWith(`${surah}:`)) remove(reciterId, key);
    save(reciterId);
    return;
  }
  const ch = await chapterFromDisk(surah, translationId, reciterId);
  const total = ch.ayahs.length;
  progress = { surah, done: 0, total };
  emit();
  for (const [i, a] of ch.ayahs.entries()) {
    if (cancelled) break;
    await fetchAyah(reciterId, a);
    progress = { surah, done: i + 1, total };
    if (i % 5 === 4 || i === total - 1) {
      save(reciterId);
      emit();
    }
  }
  save(reciterId);
}

async function run() {
  /* One that fails (a long one cut off when the app closed) does not hold up the rest; two in a row is no connection. */
  let failed = 0;
  while (queue && queue.surahs.length > 0 && !cancelled) {
    const n = queue.surahs[0];
    try {
      await downloadOne(n, queue.translationId, queue.reciterId);
      failed = 0;
    } catch {
      /* Asked for again on the next open. */
      if (++failed >= 2) break;
    }
    queue?.surahs.shift();
  }
  queue = null;
  progress = null;
  cancelled = false;
  const go = after as Queue | null;
  after = null;
  emit();
  if (go) downloadSurahs(go.surahs, go.translationId, go.reciterId);
}

/* Download one surah's recitation, or add it to the running queue. */
export function downloadSurahs(surahs: number[], translationId: number | null, reciterId: number) {
  /* One voice at a time: another one's run gives way. */
  if (queue && !cancelled && queue.reciterId !== reciterId) cancelDownloads();
  if (queue && cancelled) {
    after = { surahs: [...new Set([...(after?.reciterId === reciterId ? after.surahs : []), ...surahs])], translationId, reciterId };
    return;
  }
  if (queue) {
    /* The first is arriving now; removed meanwhile, it will not be kept, so asked for again it queues again. */
    const live = queue.surahs.filter((n, i) => i > 0 || index(reciterId).surahs.includes(n));
    for (const n of surahs) if (!live.includes(n)) queue.surahs.push(n);
    emit();
    return;
  }
  cancelled = false;
  queue = { surahs: [...surahs], translationId, reciterId };
  emit();
  void run();
}

export function cancelDownloads() {
  after = null;
  if (!queue) return;
  cancelled = true;
  queue.surahs = queue.surahs.slice(0, 1);
  emit();
}

/* Delete a surah's files (the learner removed them). */
export function removeSurahRecitation(surah: number, reciterId: number) {
  removed.set(surah, (removed.get(surah) ?? 0) + 1);
  const ix = index(reciterId);
  for (const key of Object.keys(ix.files)) if (key.startsWith(`${surah}:`)) remove(reciterId, key);
  removeWhole(reciterId, surah);
  ix.surahs = ix.surahs.filter((n) => n !== surah);
  if (queue) queue.surahs = queue.surahs.filter((n, i) => i === 0 || n !== surah);
  save(reciterId);
  emit();
}

/* The voices with any surah on this phone. */
export function keptReciters(): number[] {
  return RECITERS.map((r) => r.id).filter((id) => {
    try {
      return (indexes.has(id) || new Directory(Paths.document, "recitations", `r${id}`).exists) && index(id).surahs.length > 0;
    } catch {
      return false;
    }
  });
}

/* Keeping the whole Quran in one voice: surahs kept in another go. */
export function removeOtherVoices(reciterId: number) {
  for (const id of keptReciters()) if (id !== reciterId) for (const n of [...index(id).surahs]) removeSurahRecitation(n, id);
}

/* Delete every downloaded recitation, for every reciter. */
export function removeAllRecitations() {
  removedAll += 1;
  if (queue) cancelDownloads();
  try {
    const d = new Directory(Paths.document, "recitations");
    if (d.exists) d.delete();
  } catch {
    /* Nothing stored. */
  }
  indexes.clear();
  wholes.clear();
  bytesOnDisk.clear();
  emit();
}

export type SurahDownload = { state: "none" | "queued" | "downloading" | "done"; done: number; total: number };

export function surahDownload(surah: number, reciterId: number, ayahs: number): SurahDownload {
  const chosen = index(reciterId).surahs.includes(surah);
  if (chosen && progress && progress.surah === surah && queue?.reciterId === reciterId) return { state: "downloading", done: progress.done, total: progress.total };
  if (queue && queue.reciterId === reciterId && queue.surahs.includes(surah, chosen ? 0 : 1)) return { state: "queued", done: 0, total: ayahs };
  const ix = index(reciterId);
  if (!chosen) return { state: "none", done: 0, total: ayahs };
  const have = ayahsHeld(ix, surah);
  return { state: complete(ix, surah, ayahs) || have >= ayahs ? "done" : "none", done: have, total: ayahs };
}

/* How many surahs are on the phone, and the space they take. */
export function downloadSummary(reciterId: number): { surahs: number; bytes: number; active: Progress; queued: number } {
  const ix = index(reciterId);
  let bytes = bytesOnDisk.get(reciterId);
  if (bytes === undefined) {
    /* One native call for the folder total; the file walk is only a fallback. */
    bytes = 0;
    try {
      const d = dir(reciterId);
      const native = d.size;
      if (typeof native === "number") bytes = native;
      else for (const x of d.list()) if (x instanceof File) bytes += x.size ?? 0;
    } catch {
      bytes = 0;
    }
    bytesOnDisk.set(reciterId, bytes);
  }
  return { surahs: SURAHS.filter((m) => complete(ix, m.n, m.ayahs) || ayahsHeld(ix, m.n) >= m.ayahs).length, bytes, active: queue?.reciterId === reciterId ? progress : null, queued: queue?.reciterId === reciterId ? queue.surahs.length : 0 };
}

/* Re-renders when downloads change. */
export function useRecitationDownloads(): number {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => version,
  );
}

/*
  Keep downloaded files matching the records: called with every surah whose
  records were just re-synced. Changed URLs are fetched again (old file
  replaced), removed recitations are deleted.
*/
function reconcile(ch: QfChapter) {
  const reciterId = ch.reciterId;
  if (reciterId === null || !index(reciterId).surahs.includes(ch.surah)) return;
  const ix = index(reciterId);
  const changed: QfAyah[] = [];
  for (const a of ch.ayahs) {
    const had = ix.files[a.key];
    if (!had) continue;
    if (!a.audio?.url) remove(reciterId, a.key);
    else if (a.audio.url !== had) {
      remove(reciterId, a.key);
      changed.push(a);
    }
  }
  save(reciterId);
  if (changed.length > 0) downloadSurahs([ch.surah], ch.translationId, reciterId);
  else emit();
}
onChapterRefreshed(reconcile);

/*
  A Quranic Words word from a downloaded recording, if its surah has been
  downloaded: "wbw/002_023_017.mp3" is word 17 of 2:23. Cut with the timing
  segments; false when not downloaded, so the caller streams instead.
*/
export async function playWordFromDownload(wbwPath: string | null, reciterId: number, translationId: number | null): Promise<boolean> {
  const m = wbwPath?.match(/(\d{3})_(\d{3})_(\d{3})\.mp3$/);
  if (!m) return false;
  const [s, a, w] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const key = `${s}:${a}`;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { playClip } = require("@/lib/wordAudio") as typeof import("@/lib/wordAudio");
  const inSurah = localWord(reciterId, s, a, w);
  if (inSurah) return playClip(inSurah.uri, inSurah.from, inSurah.to);
  if (!index(reciterId).files[key]) return false;
  try {
    const ch = await chapterFromDisk(s, translationId, reciterId);
    const ayah = ch.ayahs[a - 1];
    const uri = localAudio(reciterId, key, ayah?.audio?.url);
    const seg = ayah?.audio?.segments.find((x) => x[1] === w);
    if (!uri || !seg) return false;
    return playClip(uri, seg[2], seg[3]);
  } catch {
    return false;
  }
}

const stale = (ix: Index, surah: number) => !complete(ix, surah, SURAHS[surah - 1].ayahs) || Date.now() - (ix.whole?.[surah]?.at ?? 0) > RESYNC_MS;

/*
  With it off: the surahs chosen one by one, finished if they were cut off and
  checked weekly the same way. One voice at a time, the one listened to first;
  another voice's wait for the next open. Never in the way of a running download.
*/
export function syncChosenSurahs(translationId: number | null, reciterId: number) {
  if (queue) return;
  for (const id of [reciterId, ...keptReciters().filter((x) => x !== reciterId)]) {
    const ix = index(id);
    const todo = ix.surahs.filter((n) => stale(ix, n));
    if (todo.length > 0) return downloadSurahs(todo, translationId, id);
  }
}

/*
  With offline recitation on: queue every surah not fully downloaded, and any
  whose recording was last checked over a week ago (only downloaded again if
  it has changed). Called on each app open after the records sync, and when
  the learner turns it on. Shortest first, so most surahs are ready early.
*/
export function syncOfflineRecitation(translationId: number | null, reciterId: number) {
  const ix = index(reciterId);
  const todo = SURAHS.filter((m) => stale(ix, m.n))
    .sort((a, b) => a.ayahs - b.ayahs)
    .map((m) => m.n);
  if (todo.length > 0) downloadSurahs(todo, translationId, reciterId);
}
