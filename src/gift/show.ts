import { create } from "zustand";

/* What of the gift is on screen now. Not kept: it is a moment, not a setting. */
export const useGiftShow = create<{ show: "welcome" | "dua" | null; open: (what: "welcome" | "dua") => void; close: () => void }>()((set) => ({
  show: null,
  open: (show) => set({ show }),
  close: () => set({ show: null }),
}));

export function localDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
