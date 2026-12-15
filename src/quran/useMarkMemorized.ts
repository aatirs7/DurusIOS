import { useCallback } from "react";

import type { TestRange } from "@/components/MemorizeTest";
import { useQuranStatus } from "@/state/quranStatus";

import { SURAHS } from "./tanzil";

/*
  The one way to mark ayahs memorized (owner, 15 Dec): ayahs already passed
  in the memorization test are marked at once and this returns null;
  otherwise it returns the range, and the caller shows the test in place
  (src/components/MemorizeTest.tsx), which marks them as each part passes.
  Unmarking never goes through here and needs no test.
*/
export function useMarkMemorized(): (surah: number, from: number, to: number) => TestRange | null {
  return useCallback((surah, from, to) => {
    const x = SURAHS[surah - 1];
    const st = useQuranStatus.getState();
    const passed = new Set(st.passed);
    const idx: number[] = [];
    for (let a = from; a <= to; a++) idx.push(x.start + a - 1);
    if (idx.every((i) => passed.has(i))) {
      st.setAyahs(idx, "memorized", true);
      return null;
    }
    return { surah, from, to };
  }, []);
}
