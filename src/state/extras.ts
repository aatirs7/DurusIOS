import { Platform } from "react-native";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { SURAHS } from "@/quran/tanzil";
import { PRIVATE_KEYS, type PrivateKey } from "@/theme/tokens";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";

/*
  What this account has that others do not: the private looks (owner, 17
  Dec). The server decides (GET /api/v1/extras, from a list kept only in its
  environment); the answer is kept here so the look is there offline and at
  the next launch. Signing out forgets it.

  For everyone else `looks` is empty and nothing in the app changes.
*/
/*
  The gift that goes with the looks (owner, 18 Dec): a welcome, a note and a
  dua for Fridays, for one person ("her"), with the giver able to preview it
  all. The words come from the server with the unlock and are kept here so
  they are there offline; none of them is in the app's code.
*/
export type GiftDua = { text: string; ayah?: string; arabic?: string; ref?: string };
export type Gift = {
  role: "her" | "giver";
  name: string;
  note: { eyebrow: string; title: string; body: string[]; sign: string };
  duas: GiftDua[];
  /* The places that are part of her, each a star in the welcome (owner, 25 Dec), and the ayah they end on. */
  places?: GiftPlace[];
  ending?: GiftDua;
  /* Her name in Arabic, for behind the greeting. */
  nameArabic?: string;
  /* The same name as a drawing, for the welcome: an outline `d` in a box w by h, and a scatter of points inside it (x y x y ...). It is made outside the app and comes with the gift, so the name is never in the code. */
  nameInk?: NameInk;
  /* The latest ayah the other one chose for this home page, and when (owner, 25 Dec). A reference only, never words. */
  ayah?: SentAyah;
};
export type NameInk = { w: number; h: number; d: string; p: number[] };
export type GiftPlace = { look: PrivateKey; label: string; line: string };
export type SentAyah = { surah: number; ayah: number; at: string; by: "her" | "giver" };

export type AyahOpened = { at: string; day?: string; when?: number };

type ExtrasState = Hydratable & {
  looks: PrivateKey[];
  setLooks: (looks: PrivateKey[]) => void;
  gift?: Gift | null;
  /* The welcome has been shown on this phone. */
  welcomed?: boolean;
  /* The Friday (a day key) whose dua has been shown. */
  duaSeen?: string | null;
  /* The chosen ayah that was opened (its `at`), and when, in ms. `when` is not there in what was saved before 28 Dec, only the day. */
  ayahOpened?: AyahOpened | null;
  /* When she last chose an ayah for the other home page: she has one a month. */
  choseAt?: string | null;
  setGift: (gift: Gift | null) => void;
  markWelcomed: () => void;
  markDuaSeen: (day: string) => void;
  markAyahOpened: (at: string, when: number) => void;
};

export const useExtras = create<ExtrasState>()(
  persist(
    (set) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      looks: [],
      setLooks: (looks) => set({ looks }),
      gift: null,
      welcomed: false,
      duaSeen: null,
      ayahOpened: null,
      choseAt: null,
      setGift: (gift) => set({ gift }),
      markWelcomed: () => set({ welcomed: true }),
      markDuaSeen: (duaSeen) => set({ duaSeen }),
      markAyahOpened: (at, when) => set({ ayahOpened: { at, when } }),
    }),
    {
      name: "durus:extras",
      version: 1,
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as ExtrasState,
      onRehydrateStorage: onRehydrate<ExtrasState>(),
    },
  ),
);

const API = process.env.EXPO_PUBLIC_DURUS_API ?? "";

/* Only names this build can draw. */
export function knownLooks(raw: unknown): PrivateKey[] {
  if (!Array.isArray(raw)) return [];
  return PRIVATE_KEYS.filter((k) => raw.includes(k));
}

/* The signed-in account's token, kept from the last refresh so an ayah's card can send without knowing about sign-in. */
let tokenOf: (() => Promise<string | null>) | null = null;

/* The token now, if somebody is signed in. */
export const tokenNow = async (): Promise<string | null> => (await tokenOf?.().catch(() => null)) ?? null;

/* Asks the server. A failure keeps what is stored: being offline must not take a look away. */
export async function refreshExtras(getToken: () => Promise<string | null>): Promise<void> {
  tokenOf = getToken;
  if (!API) return;
  try {
    const token = await getToken();
    if (!token) return;
    const res = await fetch(`${API}/api/v1/extras`, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) return;
    const data = (await res.json()) as { looks?: unknown; gift?: unknown };
    useExtras.getState().setLooks(knownLooks(data.looks));
    useExtras.getState().setGift(Platform.OS === "android" ? null : knownGift(data.gift)); /* The gift is on iPhone only (owner, 27 Dec). */
  } catch {
    /* Keep what is stored. */
  }
}

/* Chooses the ayah on the other one's home page. "preview": she is not switched on yet, so it came to the giver instead. */
export async function sendAyah(surah: number, ayah: number): Promise<"sent" | "preview" | "month" | "failed"> {
  try {
    const token = await tokenOf?.();
    if (!API || !token) return "failed";
    const res = await fetch(`${API}/api/v1/extras/ayah`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ surah, ayah }),
    });
    const st = useExtras.getState();
    if (res.status === 409) {
      const was = (await res.json()) as { at?: unknown };
      if (typeof was.at === "string") useExtras.setState({ choseAt: was.at });
      return "month";
    }
    if (!res.ok) return "failed";
    const data = (await res.json()) as { sent?: unknown; ayah?: unknown };
    if (data.sent === true) {
      if (st.gift?.role === "her") useExtras.setState({ choseAt: knownAyah(data.ayah)?.at ?? new Date().toISOString() });
      return "sent";
    }
    const kept = knownAyah(data.ayah);
    if (st.gift && kept) st.setGift({ ...st.gift, ayah: kept });
    return "preview";
  } catch {
    return "failed";
  }
}

/* She has one choice a calendar month (owner, 27 Dec); the server keeps the rule, by the same clock. If this month's is used: the day the next one opens. */
export function nextChoice(choseAt: string | null | undefined, now: Date): Date | null {
  const was = choseAt ? new Date(choseAt) : null;
  if (!was || Number.isNaN(was.getTime()) || was.getUTCFullYear() !== now.getUTCFullYear() || was.getUTCMonth() !== now.getUTCMonth()) return null;
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

/* The chosen ayah to show: for as long as it has not been opened, then for 24 hours from when it was (owner, 28 Dec), and then the daily ones again. */
export const CHOSEN_MS = 24 * 3_600_000;
export function ayahToShow(gift: Gift | null | undefined, opened: AyahOpened | null | undefined, now: Date): SentAyah | null {
  const a = gift?.ayah;
  if (!a) return null;
  if (opened?.at !== a.at) return a;
  /* Opened before the time was kept: its day began at the latest at its midnight. */
  const when = opened.when ?? Date.parse(`${opened.day ?? ""}T00:00:00`);
  return now.getTime() - when < CHOSEN_MS ? a : null;
}

export function forgetExtras(): void {
  tokenOf = null;
  const st = useExtras.getState();
  if (st.looks.length) st.setLooks([]);
  if (st.gift) st.setGift(null);
  if (st.choseAt) useExtras.setState({ choseAt: null });
}

const str = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");

/* A reference to an ayah that exists, or nothing. */
export function knownAyah(raw: unknown): SentAyah | undefined {
  const a = (raw ?? {}) as Record<string, unknown>;
  const surah = typeof a.surah === "number" ? SURAHS[a.surah - 1] : undefined;
  if (!surah || typeof a.ayah !== "number" || !Number.isInteger(a.ayah) || a.ayah < 1 || a.ayah > surah.ayahs) return undefined;
  const at = str(a.at, 40);
  return at && (a.by === "her" || a.by === "giver") ? { surah: a.surah as number, ayah: a.ayah, at, by: a.by } : undefined;
}

/* The gift as this build can show it, or nothing: anything malformed is no gift at all. */
export function knownGift(raw: unknown): Gift | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as Record<string, unknown>;
  if (g.role !== "her" && g.role !== "giver") return null;
  const name = str(g.name, 40);
  const n = (g.note ?? {}) as Record<string, unknown>;
  const body = Array.isArray(n.body) ? n.body.map((b) => str(b, 600)).filter(Boolean).slice(0, 12) : [];
  if (!name || body.length === 0) return null;
  const duas: GiftDua[] = [];
  for (const d of Array.isArray(g.duas) ? g.duas.slice(0, 60) : []) {
    const x = (d ?? {}) as Record<string, unknown>;
    const text = str(x.text, 500);
    if (!text) continue;
    const dua: GiftDua = { text };
    if (/^\d{1,3}:\d{1,3}$/.test(str(x.ayah, 8))) dua.ayah = str(x.ayah, 8);
    if (str(x.arabic, 800)) dua.arabic = str(x.arabic, 800);
    if (str(x.ref, 80)) dua.ref = str(x.ref, 80);
    duas.push(dua);
  }
  const places: GiftPlace[] = [];
  for (const p of Array.isArray(g.places) ? g.places : []) {
    const x = (p ?? {}) as Record<string, unknown>;
    const look = knownLooks([x.look])[0];
    const label = str(x.label, 30);
    if (look && label && places.length < 6 && !places.some((q) => q.look === look)) places.push({ look, label, line: str(x.line, 200) });
  }
  const e = (g.ending ?? {}) as Record<string, unknown>;
  const ending: GiftDua | null = str(e.text, 500) ? { text: str(e.text, 500), ...(/^\d{1,3}:\d{1,3}$/.test(str(e.ayah, 8)) ? { ayah: str(e.ayah, 8) } : {}), ...(str(e.ref, 80) ? { ref: str(e.ref, 80) } : {}) } : null;
  return {
    role: g.role,
    name,
    note: { eyebrow: str(n.eyebrow, 60), title: str(n.title, 80), body, sign: str(n.sign, 40) },
    duas,
    ...(places.length ? { places } : {}),
    ...(ending ? { ending } : {}),
    ...(str(g.nameArabic, 40) ? { nameArabic: str(g.nameArabic, 40) } : {}),
    ...(knownInk(g.nameInk) ? { nameInk: knownInk(g.nameInk)! } : {}),
    ...(knownAyah(g.ayah) ? { ayah: knownAyah(g.ayah) } : {}),
  };
}

/* Only plain path commands and numbers, and points in pairs inside the box. */
function knownInk(raw: unknown): NameInk | null {
  const x = (raw ?? {}) as Record<string, unknown>;
  const d = str(x.d, 8000);
  const size = (v: unknown): v is number => typeof v === "number" && v > 0 && v <= 4000;
  if (!size(x.w) || !size(x.h) || !/^M[MLQCZ0-9 .-]+$/.test(d)) return null;
  const p = str(x.p, 4000).split(" ").map(Number);
  if (p.length < 20 || p.length > 440 || p.length % 2 || !p.every((v) => Number.isFinite(v) && v >= 0 && v <= 4000)) return null;
  return { w: x.w, h: x.h, d, p };
}

/* The dua for the week a date falls in: they take turns, one a week, in the order given. */
export function duaFor(duas: GiftDua[], date: Date): GiftDua | null {
  if (duas.length === 0) return null;
  const week = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000 + 3) / 7);
  return duas[((week % duas.length) + duas.length) % duas.length];
}
