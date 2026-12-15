import { useRouter } from "expo-router";
import { useCallback } from "react";

import { useQuranStatus } from "@/state/quranStatus";

import { SURAHS } from "./tanzil";

/*
  The one way to mark ayahs memorized (owner, 15 Dec): ayahs already passed
  in the memorization test are marked at once; otherwise the test opens for
  the range (src/app/memorize-test.tsx), which marks them as each part
  passes. Unmarking never goes through here and needs no test.
*/
export function useMarkMemorized(): (surah: number, from: number, to: number) => void {
  const router = useRouter();
  return useCallback(
    (surah, from, to) => {
      const x = SURAHS[surah - 1];
      const st = useQuranStatus.getState();
      const passed = new Set(st.passed);
      const idx: number[] = [];
      for (let a = from; a <= to; a++) idx.push(x.start + a - 1);
      if (idx.every((i) => passed.has(i))) {
        st.setAyahs(idx, "memorized", true);
        return;
      }
      router.push({ pathname: "/memorize-test", params: { surah: String(surah), from: String(from), to: String(to) } });
    },
    [router],
  );
}
