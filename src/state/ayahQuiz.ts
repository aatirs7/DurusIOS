import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { QuizHistory } from "@/quiz/ayahQuiz";

import { jsonStorage, onRehydrate, type Hydratable } from "./storage";

/*
  How each ayah has gone in Test yourself (src/quiz/ayahQuiz.ts), so missed
  ayahs come back first. Device only, like the marks it builds on; cleared
  with the account.
*/

type AyahQuizState = Hydratable & {
  history: QuizHistory;
  answer: (ayah: number, right: boolean) => void;
};

export const useAyahQuiz = create<AyahQuizState>()(
  persist(
    (set, get) => ({
      _hydrated: false,
      markHydrated: () => set({ _hydrated: true }),
      history: {},
      answer: (ayah, right) => {
        const e = get().history[ayah] ?? { right: 0, wrong: 0, last: 0 };
        set({ history: { ...get().history, [ayah]: { right: e.right + (right ? 1 : 0), wrong: e.wrong + (right ? 0 : 1), last: Date.now() } } });
      },
    }),
    {
      name: "durus:ayah-quiz",
      version: 1,
      storage: jsonStorage,
      partialize: ({ _hydrated, markHydrated, ...rest }) => rest as AyahQuizState,
      onRehydrateStorage: onRehydrate<AyahQuizState>(),
    },
  ),
);
