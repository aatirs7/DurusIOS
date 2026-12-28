import { create } from "zustand";
import { persist } from "zustand/middleware";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";
import type { GardenStyle } from "@/onboarding/Tour";
import { addToCollection, collectionsOf, createCollection, deleteCollection, dropFromCollections, newCollectionId, removeFromCollection, renameCollection, type Collection } from "@/quran/bookmarks";
import { DEFAULT_SHARE_PARTS, type ShareParts } from "@/quran/share";

/*
  Device preferences that have no column in settings yet.

  The morning adhkar reminder lives here rather than in the settings table so it
  ships without a migration. It moves to settings, next to the other reminder
  columns, the next time that table changes for another reason.
*/
type PrefsState = Hydratable & {
  /* What to call them, asked in onboarding: "Assalamu alaikum, Name". */
  name: string;
  setName: (name: string) => void;
  adhkarReminder: boolean;
  setAdhkarReminder: (on: boolean) => void;
  /* Where reading stopped, for Resume. */
  lastRead: { surah: number; ayah: number } | null;
  setLastRead: (at: { surah: number; ayah: number }) => void;
  /* Offline recitation: null until the learner has been asked once; true
     keeps every surah's recitation on the phone, automatically. */
  offlineAudio: boolean | null;
  setOfflineAudio: (on: boolean, reciterId?: number) => void;
  /* How many times the reader has been opened, so the offline question waits for a second visit. */
  readerOpens: number;
  noteReaderOpen: () => void;
  /* Recitation practice also checks tajweed (Tilawa's Pronunciation Mode). */
  reciteTajweed: boolean;
  /* Tajweed colours on the mushaf pages (a friend's ask, 17 Dec). */
  mushafTajweed: boolean;
  setMushafTajweed: (on: boolean) => void;
  /* How large the mushaf's words were last made with the magnifying glass, times the printed size (owner, 27 Dec). */
  mushafZoom?: number;
  setMushafZoom: (z: number) => void;
  /* Which today's ayah was last opened from its chip (28 Dec); until then the chip glitters. */
  todayOpened?: string;
  setTodayOpened: (key: string) => void;
  /* Layers turned off on the long-press ayah card (owner, 17 Dec). */
  cardHidden: CardLayer[];
  toggleCard: (layer: CardLayer) => void;
  /* The reader's quick options bar, folded down to one round button. */
  readerBarHidden: boolean;
  /* Which Garden look the onboarding preview shows (owner testing, 13 Dec; picked with the chips on top of it). */
  gardenLook: GardenStyle;
  /* The Flower look picked in onboarding (or the toggle). It sits on the light palette until the Flower theme is built. */
  setGardenLook: (v: GardenStyle) => void;
  setReaderBarHidden: (v: boolean) => void;
  setReciteTajweed: (on: boolean) => void;
  /* Where each surah was left, so reopening one resumes it. */
  surahPos: Record<number, number>;
  /* A place pinned in a surah by hand (owner, 25 Dec: "pin it so next time I can see where I am"). Not there until one is pinned: read with ??. */
  pins?: Record<number, number>;
  setPin: (surah: number, ayah: number | null) => void;
  /* The reader's view and Arabic size. */
  readerView: ReaderView;
  readerWords: boolean;
  setReaderView: (v: ReaderStep) => void;
  /* Set once the translation has become what the reader opens with (see merge below). */
  translationFirst?: boolean;
  arabicSize: number;
  setArabicSize: (n: number) => void;
  /* Quran Foundation translation and reciter. Saheeh International is 20 (The Clear
     Quran, 131, is not licensed to this client), Alafasy is 7. */
  translationId: number;
  reciterId: number;
  setReciter: (id: number) => void;
  /* How fast recitations play (src/lib/listenSpeed.ts). Not there until chosen: read with ?? 1. */
  listenSpeed?: number;
  setListenSpeed: (speed: number) => void;
  /* Durus opens where it was left however long ago that was (src/lib/place.ts). Not there: for an hour. */
  keepPlace?: boolean;
  setKeepPlace: (on: boolean) => void;
  /* The voice that speaks the translation after each ayah (src/quran/spoken.ts). Not there: off. */
  spoken?: string;
  /* Urdu offered in the player beside English (Settings, Reciter and offline). Not there: off (owner, 28 Dec). */
  urduVoice?: boolean;
  setUrduVoice: (on: boolean) => void;
  setSpoken: (voice: string | undefined) => void;
  /* Whose recitation is kept on the phone when offlineAudio is on: only one at a time, and not changed by listening to another. */
  offlineReciter: number;
  setTranslationId: (id: number) => void;
  /* Reader look. */
  reader: ReaderLook;
  setReader: (patch: Partial<ReaderLook>) => void;
  /* Ayahs read, per local day, as global indexes. Kept for 60 days. */
  readLog: Record<string, number[]>;
  logRead: (day: string, index: number) => void;
  /* Ayahs a day that count as the daily Quran portion in Barakah. */
  readingGoal: number;
  setReadingGoal: (n: number) => void;
  /* Searches that led somewhere, newest first, at most eight. */
  recentSearches: string[];
  /* First-visit tips already put away (PageTip). */
  tipsSeen: string[];
  /** Developer rows in Settings (Preview onboarding, Recitation test). Hold the version in About. */
  devTools: boolean;
  /** Progress backup turned off in Settings (src/sync/progressBackup.ts). On unless turned off. */
  backupOff: boolean;
  setBackupOff: (off: boolean) => void;
  /** Usage counts turned off in Settings (src/lib/usage.ts). */
  usageOff: boolean;
  setUsageOff: (off: boolean) => void;
  /** Seen the one-time notice that search uses AI (Apple 5.1.2(i)). Nothing goes to the AI before it. */
  aiNoticeSeen: boolean;
  setAiNoticeSeen: () => void;
  setDevTools: (on: boolean) => void;
  markTipSeen: (id: string) => void;
  resetTips: () => void;
  rememberSearch: (q: string) => void;
  clearSearches: () => void;
  /* Bookmarked ayahs, by global index, newest first. */
  bookmarks: number[];
  /** When each bookmark was last added or removed, so a backup merge keeps a removal (src/quran/progressMerge.ts). */
  bookmarkAt: Record<number, number>;
  toggleBookmark: (index: number) => void;
  /**
    Named collections of bookmarks, and the ids of deleted ones with when (src/quran/bookmarks.ts).
    Both are missing in data saved before 18 Dec: always read with `?? []` and `?? {}`.
  */
  bookmarkCollections?: Collection[];
  bookmarkCollectionsGone?: Record<string, number>;
  /** Makes a collection, with these ayahs in it, and gives back its id (null without a name). */
  createCollection: (name: string, ayahs?: number[]) => string | null;
  renameCollection: (id: string, name: string) => void;
  /** The bookmarks in it stay bookmarked. */
  deleteCollection: (id: string) => void;
  /** Puts a bookmarked ayah in a collection, or takes it out. */
  setInCollection: (id: string, index: number, on: boolean) => void;
  /* What an ayah share carries, as last picked in the share sheet. */
  shareParts: ShareParts;
  setShareParts: (parts: ShareParts) => void;
};

/* What the long-press card can show around the ayah. */
export type CardLayer = "transliteration" | "meanings" | "translation";
/* "indopak" is its own text as well as a typeface (src/quran/indopak.ts). */
export type ReaderFont = "amiriQuran" | "indopak" | "scheherazade" | "naskh" | "amiri" | "lateef";
export type ReaderLook = {
  font: ReaderFont;
  /* Line height as a multiple of the font size. */
  spacing: "compact" | "normal" | "airy";
  tone: "app" | "paper" | "sepia" | "night";
  /* One ayah per row, or the text flowing on like a page. */
  layout: "ayah" | "flow";
  align: "right" | "center";
  marks: boolean;
  numbers: boolean;
};
export const DEFAULT_LOOK: ReaderLook = { font: "amiriQuran", spacing: "normal", tone: "app", layout: "ayah", align: "right", marks: true, numbers: true };

/*
  What the Translate button steps through (owner, 17 Dec): the translation;
  then the transliteration under each word, with the translation; then each
  word's meaning under it; then the Arabic alone.
  "words" is saved as "translation" with readerWords beside it, because the
  App Store build knows only the three ReaderView words.
*/
export type ReaderView = "arabic" | "translation" | "transliteration";
export type ReaderStep = ReaderView | "words";
export const READER_STEPS: ReaderStep[] = ["translation", "transliteration", "words", "arabic"];
/* The step after this one. */
export function nextStep(v: ReaderStep): ReaderStep {
  return READER_STEPS[(READER_STEPS.indexOf(v) + 1) % READER_STEPS.length];
}
export function readerStep(st: { readerView: ReaderView; readerWords?: boolean }): ReaderStep {
  return st.readerView === "translation" && st.readerWords ? "words" : st.readerView;
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set, get) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      name: "",
      setName: (name) => set({ name: name.trim().slice(0, 40) }),
      adhkarReminder: false,
      setAdhkarReminder: (adhkarReminder) => set({ adhkarReminder }),
      lastRead: null,
      setLastRead: (lastRead) => set((st) => ({ lastRead, surahPos: { ...st.surahPos, [lastRead.surah]: lastRead.ayah } })),
      surahPos: {},
      setPin: (surah, ayah) =>
        set((st) => {
          const pins = { ...(st.pins ?? {}) };
          if (ayah === null) delete pins[surah];
          else pins[surah] = ayah;
          return { pins };
        }),
      offlineAudio: null,
      setOfflineAudio: (offlineAudio, offlineReciter) => set({ offlineAudio, ...(offlineReciter ? { offlineReciter } : {}) }),
      readerOpens: 0,
      noteReaderOpen: () => set((st) => ({ readerOpens: (st.readerOpens ?? 0) + 1 })),
      reciteTajweed: false,
      readerBarHidden: false,
      mushafTajweed: false,
      setMushafTajweed: (mushafTajweed) => set({ mushafTajweed }),
      setMushafZoom: (mushafZoom) => set({ mushafZoom }),
      setTodayOpened: (todayOpened) => set({ todayOpened }),
      cardHidden: [],
      toggleCard: (layer) => set((st) => ({ cardHidden: (st.cardHidden ?? []).includes(layer) ? st.cardHidden.filter((x) => x !== layer) : [...(st.cardHidden ?? []), layer] })),
      gardenLook: "bloomGarden",
      setGardenLook: (gardenLook) => set({ gardenLook }),
      setReaderBarHidden: (readerBarHidden) => set({ readerBarHidden }),
      setReciteTajweed: (reciteTajweed) => set({ reciteTajweed }),
      readerView: "translation",
      translationFirst: true,
      readerWords: false,
      setReaderView: (v) => set({ readerView: v === "words" ? "translation" : v, readerWords: v === "words" }),
      arabicSize: 28,
      setArabicSize: (arabicSize) => set({ arabicSize: Math.min(40, Math.max(22, arabicSize)) }),
      translationId: 20,
      reciterId: 7,
      setReciter: (reciterId) => set({ reciterId }),
      setListenSpeed: (listenSpeed) => set({ listenSpeed }),
      setSpoken: (spoken) => set({ spoken }),
      /* Turned off, it is not left speaking. */
      setUrduVoice: (urduVoice) => set((st) => ({ urduVoice, spoken: !urduVoice && st.spoken === "ur" ? undefined : st.spoken })),
      setKeepPlace: (keepPlace) => set({ keepPlace }),
      offlineReciter: 7,
      setTranslationId: (translationId) => set({ translationId }),
      reader: DEFAULT_LOOK,
      setReader: (patch) => set((st) => ({ reader: { ...DEFAULT_LOOK, ...st.reader, ...patch } })),
      readingGoal: 10,
      setReadingGoal: (n) => set({ readingGoal: Math.min(300, Math.max(1, Math.round(n))) }),
      recentSearches: [],
      tipsSeen: [],
      devTools: false,
      backupOff: false,
      setBackupOff: (backupOff) => set({ backupOff }),
      usageOff: false,
      setUsageOff: (usageOff) => set({ usageOff }),
      aiNoticeSeen: false,
      setAiNoticeSeen: () => set({ aiNoticeSeen: true }),
      setDevTools: (devTools) => set({ devTools }),
      markTipSeen: (id) => set((st) => ((st.tipsSeen ?? []).includes(id) ? {} : { tipsSeen: [...(st.tipsSeen ?? []), id] })),
      resetTips: () => set({ tipsSeen: [] }),
      rememberSearch: (q) =>
        set((st) => {
          const t = q.trim();
          if (!t) return {};
          return { recentSearches: [t, ...(st.recentSearches ?? []).filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 8) };
        }),
      clearSearches: () => set({ recentSearches: [] }),
      readLog: {},
      logRead: (day, index) =>
        set((st) => {
          const today = st.readLog[day] ?? [];
          if (today.includes(index)) return {};
          const next: Record<string, number[]> = { ...st.readLog, [day]: [...today, index] };
          const keep = Object.keys(next).sort().slice(-60);
          return { readLog: Object.fromEntries(keep.map((k) => [k, next[k]])) };
        }),
      bookmarks: [],
      bookmarkAt: {},
      toggleBookmark: (index) =>
        set((st) => ({
          bookmarks: st.bookmarks.includes(index) ? st.bookmarks.filter((b) => b !== index) : [index, ...st.bookmarks],
          bookmarkAt: { ...st.bookmarkAt, [index]: Date.now() },
          /* A bookmark removed leaves every collection. */
          ...(st.bookmarks.includes(index) && collectionsOf(st.bookmarkCollections, index).length > 0
            ? { bookmarkCollections: dropFromCollections(st.bookmarkCollections, index, Date.now()) }
            : {}),
        })),
      createCollection: (name, ayahs) => {
        const now = Date.now();
        const id = newCollectionId(now);
        const had = get().bookmarkCollections ?? [];
        const kept = get().bookmarks ?? [];
        const next = createCollection(had, id, name, now, (ayahs ?? []).filter((g) => kept.includes(g)));
        if (next === had) return null;
        set({ bookmarkCollections: next });
        return id;
      },
      renameCollection: (id, name) =>
        set((st) => {
          const next = renameCollection(st.bookmarkCollections, id, name, Date.now());
          return next === (st.bookmarkCollections ?? next) ? {} : { bookmarkCollections: next };
        }),
      deleteCollection: (id) =>
        set((st) => {
          if (!(st.bookmarkCollections ?? []).some((c) => c.id === id)) return {};
          const next = deleteCollection(st.bookmarkCollections, st.bookmarkCollectionsGone, id, Date.now());
          return { bookmarkCollections: next.collections, bookmarkCollectionsGone: next.gone };
        }),
      setInCollection: (id, index, on) =>
        set((st) => {
          if (on && !(st.bookmarks ?? []).includes(index)) return {};
          const next = on ? addToCollection(st.bookmarkCollections, id, index, Date.now()) : removeFromCollection(st.bookmarkCollections, id, index, Date.now());
          return next === (st.bookmarkCollections ?? next) ? {} : { bookmarkCollections: next };
        }),
      shareParts: DEFAULT_SHARE_PARTS,
      setShareParts: (shareParts) => set({ shareParts }),
    }),
    {
      name: "durus:prefs",
      version: 1,
      storage: jsonStorage,
      /*
        Everyone starts from Arabic with its translation, once (owner, 17 Dec).
        The App Store build saves "arabic" on its first launch before any
        update lands, so a new default alone would reach nobody.
      */
      merge: (saved, now) => {
        const was = (saved ?? {}) as Partial<PrefsState>;
        const next = { ...now, ...was };
        if (saved && !was.translationFirst) {
          /* The flowing page shows no translation, so this starts from ayah by ayah. */
          return { ...next, readerView: "translation", reader: { ...DEFAULT_LOOK, ...next.reader, layout: "ayah" }, translationFirst: true };
        }
        return next;
      },
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as PrefsState,
      onRehydrateStorage: onRehydrate<PrefsState>(),
    },
  ),
);
