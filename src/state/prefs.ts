import { create } from "zustand";
import { persist } from "zustand/middleware";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";
import type { GardenStyle } from "@/onboarding/Tour";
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
  setOfflineAudio: (on: boolean) => void;
  /* How many times the reader has been opened, so the offline question waits for a second visit. */
  readerOpens: number;
  noteReaderOpen: () => void;
  /* Recitation practice also checks tajweed (Tilawa's Pronunciation Mode). */
  reciteTajweed: boolean;
  /* Tajweed colours on the mushaf pages (a friend's ask, 17 Dec). */
  mushafTajweed: boolean;
  setMushafTajweed: (on: boolean) => void;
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
  /* The reader's view and Arabic size. */
  readerView: ReaderView;
  setReaderView: (v: ReaderView) => void;
  /* Two or more layers ticked together in Aa (owner, 17 Dec), or empty. readerView stays the
     on and off switch and always holds one plain view, which the App Store build also understands. */
  readerLayers: ReaderLayer[];
  toggleReaderLayer: (l: ReaderLayer) => void;
  arabicSize: number;
  setArabicSize: (n: number) => void;
  /* Quran Foundation translation and reciter. Saheeh International is 20 (The Clear
     Quran, 131, is not licensed to this client), Alafasy is 7. */
  translationId: number;
  reciterId: number;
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
  /* What an ayah share carries, as last picked in the share sheet. */
  shareParts: ShareParts;
  setShareParts: (parts: ShareParts) => void;
};

export type ReaderFont = "amiriQuran" | "scheherazade" | "naskh" | "amiri" | "lateef";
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

export type ReaderView = "arabic" | "translation" | "wordTranslation" | "transliteration" | "wordTransliteration";
export type ReaderLayer = Exclude<ReaderView, "arabic">;
const LAYER_ORDER: ReaderLayer[] = ["wordTranslation", "wordTransliteration", "translation", "transliteration"];

/* What the reader shows under the Arabic: nothing, one layer, or the ticked ones together. */
export function shownLayers(view: ReaderView, together: ReaderLayer[] | undefined): ReaderLayer[] {
  if (view === "arabic") return [];
  return together && together.length > 1 ? together : [view];
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      name: "",
      setName: (name) => set({ name: name.trim().slice(0, 40) }),
      adhkarReminder: false,
      setAdhkarReminder: (adhkarReminder) => set({ adhkarReminder }),
      lastRead: null,
      setLastRead: (lastRead) => set((st) => ({ lastRead, surahPos: { ...st.surahPos, [lastRead.surah]: lastRead.ayah } })),
      surahPos: {},
      offlineAudio: null,
      setOfflineAudio: (offlineAudio) => set({ offlineAudio }),
      readerOpens: 0,
      noteReaderOpen: () => set((st) => ({ readerOpens: (st.readerOpens ?? 0) + 1 })),
      reciteTajweed: false,
      readerBarHidden: false,
      mushafTajweed: false,
      setMushafTajweed: (mushafTajweed) => set({ mushafTajweed }),
      gardenLook: "bloomGarden",
      setGardenLook: (gardenLook) => set({ gardenLook }),
      setReaderBarHidden: (readerBarHidden) => set({ readerBarHidden }),
      setReciteTajweed: (reciteTajweed) => set({ reciteTajweed }),
      readerView: "arabic",
      setReaderView: (readerView) => set({ readerView }),
      readerLayers: [],
      toggleReaderLayer: (l) =>
        set((st) => {
          const now = shownLayers(st.readerView, st.readerLayers);
          const next = LAYER_ORDER.filter((k) => (k === l ? !now.includes(k) : now.includes(k)));
          return { readerView: next[0] ?? "arabic", readerLayers: next.length > 1 ? next : [] };
        }),
      arabicSize: 28,
      setArabicSize: (arabicSize) => set({ arabicSize: Math.min(40, Math.max(22, arabicSize)) }),
      translationId: 20,
      reciterId: 7,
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
        })),
      shareParts: DEFAULT_SHARE_PARTS,
      setShareParts: (shareParts) => set({ shareParts }),
    }),
    {
      name: "durus:prefs",
      version: 1,
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as PrefsState,
      onRehydrateStorage: onRehydrate<PrefsState>(),
    },
  ),
);
