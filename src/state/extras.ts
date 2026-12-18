import { create } from "zustand";
import { persist } from "zustand/middleware";

import { PRIVATE_KEYS, type PrivateKey } from "@/theme/tokens";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";

/*
  What this account has that others do not: the private looks (owner, 17
  Dec). The server decides (GET /api/v1/extras, from a list kept only in its
  environment); the answer is kept here so the look is there offline and at
  the next launch. Signing out forgets it.

  For everyone else `looks` is empty and nothing in the app changes.
*/
type ExtrasState = Hydratable & {
  looks: PrivateKey[];
  setLooks: (looks: PrivateKey[]) => void;
};

export const useExtras = create<ExtrasState>()(
  persist(
    (set) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      looks: [],
      setLooks: (looks) => set({ looks }),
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

/* Asks the server. A failure keeps what is stored: being offline must not take a look away. */
export async function refreshExtras(getToken: () => Promise<string | null>): Promise<void> {
  if (!API) return;
  try {
    const token = await getToken();
    if (!token) return;
    const res = await fetch(`${API}/api/v1/extras`, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) return;
    const data = (await res.json()) as { looks?: unknown };
    useExtras.getState().setLooks(knownLooks(data.looks));
  } catch {
    /* Keep what is stored. */
  }
}

export function forgetExtras(): void {
  if (useExtras.getState().looks.length) useExtras.getState().setLooks([]);
}
