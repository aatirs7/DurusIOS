import { Directory, File, Paths } from "expo-file-system";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { surahWords } from "./mushafPage";
import { PAGES, pageOf } from "./pages";
import { RESYNC_MS } from "./qf";
import { getQuran, quranApiConfigured } from "./remote";
import { SURAHS } from "./tanzil";

/*
  The printed mushaf's lines on the phone (owner, 17 Dec: better than
  downloading a page the first time it is opened). The whole mushaf is about
  0.4 MB, so all of it is fetched quietly a few seconds after launch, ahead of
  the surah records, in 13 parts of 50 pages, and kept for offline use. A page
  opened before its part has arrived fetches that part first. Refreshed
  weekly, like every Quran Foundation record.
*/
const PART = 50;
const PARTS = Math.ceil(PAGES / PART);
const SLOW_MS = 2500;
const partOf = (page: number) => Math.ceil(page / PART);

type Part = { from: number; pages: string[][] };
const memory = new Map<number, Part>();
const inflight = new Map<number, Promise<Part>>();
const listeners = new Set<() => void>();
function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
function keep(part: number, value: Part) {
  memory.set(part, value);
  for (const fn of listeners) fn();
}

function fileFor(part: number): File {
  const d = new Directory(Paths.document, "quran-foundation");
  if (!d.exists) d.create({ idempotent: true, intermediates: true });
  return new File(d, `mushaf-${part}.json`);
}

const whole = (p: Part | null, part: number): p is Part =>
  !!p && p.from === (part - 1) * PART + 1 && Array.isArray(p.pages) && p.pages.length === Math.min(PART, PAGES - p.from + 1) && p.pages.every((x) => Array.isArray(x) && x.length === 15);

function download(part: number): Promise<Part> {
  const running = inflight.get(part);
  if (running) return running;
  const p = getQuran<Part>(`mushaf/${part}`)
    .then((got) => {
      if (!whole(got, part)) throw new Error(`mushaf part ${part}: not whole`);
      keep(part, got);
      try {
        fileFor(part).write(JSON.stringify(got));
      } catch {
        /* Kept in memory until the next launch. */
      }
      return got;
    })
    .finally(() => inflight.delete(part));
  inflight.set(part, p);
  return p;
}

async function load(part: number): Promise<Part> {
  const hot = memory.get(part);
  if (hot) return hot;
  try {
    const f = fileFor(part);
    const kept = f.exists ? (JSON.parse(await f.text()) as Part) : null;
    if (whole(kept, part)) {
      keep(part, kept);
      return kept;
    }
  } catch {
    /* Unreadable: fetched again. */
  }
  return download(part);
}

/* Called on each app open: any part missing, or kept more than a week. Stops at the first failure and picks up on the next open. */
let syncing = false;
export async function syncMushaf(): Promise<void> {
  if (syncing || !quranApiConfigured()) return;
  syncing = true;
  try {
    for (let part = 1; part <= PARTS; part++) {
      const f = fileFor(part);
      const at = f.exists ? f.modificationTime : null;
      if (at !== null && at !== undefined && Date.now() - at < RESYNC_MS) continue;
      await download(part);
    }
  } catch {
    /* Offline. */
  } finally {
    syncing = false;
  }
}

/* A page's lines: undefined while they load, null when they cannot be had yet (offline before the first download, or a slow connection). */
export function useMushafLines(page: number): string[] | null | undefined {
  const part = partOf(page);
  /* Read through the store, so a part that lands at any moment is drawn. */
  const got = useSyncExternalStore(subscribe, () => memory.get(part));
  const [missing, setMissing] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    const plain = () => alive && setMissing(part);
    /* A slow connection: the plain page meanwhile, then the printed one when it lands. */
    const slow = setTimeout(plain, SLOW_MS);
    load(part)
      .catch(plain)
      .finally(() => clearTimeout(slow));
    return () => {
      alive = false;
      clearTimeout(slow);
    };
  }, [part]);
  if (got) return got.pages[page - got.from];
  return missing === part ? null : undefined;
}

/* A surah's words with their tajweed marks, for the flowing page: null until asked for and here, "missing" when they cannot be had yet. */
export function useSurahWords(surah: number, on: boolean): string[][] | "missing" | null {
  const version = useSyncExternalStore(subscribe, () => memory.size);
  const [missing, setMissing] = useState(0);
  const { start, ayahs } = SURAHS[surah - 1];
  const first = partOf(pageOf(start));
  const last = partOf(pageOf(start + ayahs - 1));
  useEffect(() => {
    if (!on) return;
    let alive = true;
    setMissing(0);
    for (let part = first; part <= last; part++) load(part).catch(() => alive && setMissing(surah));
    return () => {
      alive = false;
    };
  }, [on, surah, first, last]);
  const words = useMemo(
    () =>
      on
        ? surahWords(surah, (page) => {
            const got = memory.get(partOf(page));
            return got?.pages[page - got.from];
          })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [on, surah, version],
  );
  return words ?? (on && missing === surah ? "missing" : null);
}

/* Get a page's part ready before the mushaf is opened. */
export function warmMushaf(page: number): void {
  if (!quranApiConfigured()) return;
  void load(partOf(page)).catch(() => undefined);
}
