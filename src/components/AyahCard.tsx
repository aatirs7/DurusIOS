import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";

import { AyahZoom } from "@/components/AyahZoom";
import { MemorizeTestSheet, type TestRange } from "@/components/MemorizeTest";
import { useQuranType } from "@/components/QuranSheets";
import { useIndopak, withScript } from "@/quran/indopak";
import { translationName, type QfChapter } from "@/quran/qf";
import { loadChapter, quranApiConfigured } from "@/quran/remote";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, refOf } from "@/quran/text";
import { useMarkMemorized } from "@/quran/useMarkMemorized";
import { canRecite } from "@/recite/native";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus, useStatusMaps } from "@/state/quranStatus";
import { passageFrom } from "@/state/revision";

/*
  The reader's long-press ayah card, for a page that does not hold the surah's
  layers itself: the mushaf (owner, 17 Dec). `g` is the ayah's global index.
*/
export function AyahCard({ g, onClose, plain = true, onRead }: { g: number | null; onClose: () => void; /* The Arabic alone, large; false: with its translation and words, as the reader's card is set. */ plain?: boolean; onRead?: (surah: number, ayah: number) => void }) {
  const router = useRouter();
  const translationId = usePrefs((st) => st.translationId) ?? 20;
  const reciterId = usePrefs((st) => st.reciterId) ?? 7;
  const bookmarks = usePrefs((st) => st.bookmarks);
  const toggleBookmark = usePrefs((st) => st.toggleBookmark);
  const setAyah = useQuranStatus((st) => st.setAyah);
  const maps = useStatusMaps();
  const markMemorized = useMarkMemorized();
  const [test, setTest] = useState<TestRange | null>(null);
  const at = g === null ? null : refOf(g);
  const surah = at?.surah ?? null;
  const { script } = useIndopak(surah, usePrefs((st) => st.reader)?.font === "indopak");
  const type = useQuranType(undefined, !!script);
  const [loaded, setLoaded] = useState<{ surah: number; qf: QfChapter | null } | null>(null);
  useEffect(() => {
    if (surah === null || !quranApiConfigured()) return;
    let alive = true;
    loadChapter(surah, translationId, reciterId)
      .then((qf) => alive && setLoaded({ surah, qf }))
      .catch(() => alive && setLoaded({ surah, qf: null }));
    return () => {
      alive = false;
    };
  }, [surah, translationId, reciterId]);
  const here = loaded && loaded.surah === surah ? loaded : null;
  const layer = here?.qf && at ? here.qf.ayahs[at.ayah - 1] : null;
  const shown = useMemo(() => (script && at ? withScript(layer, script.ayahs[at.ayah - 1]) : layer), [script, layer, at?.ayah]); // eslint-disable-line react-hooks/exhaustive-deps
  const memorized = g !== null && maps.memorized[g] === 1;
  return (
    <>
      <MemorizeTestSheet range={test} onClose={() => setTest(null)} />
      {g !== null && at ? (
        <AyahZoom
          visible
          plain={plain}
          onClose={onClose}
          onRead={
            onRead
              ? () => {
                  onClose();
                  onRead(at.surah, at.ayah);
                }
              : undefined
          }
          title={`${SURAHS[at.surah - 1].en} ${at.surah}:${at.ayah}`}
          at={at}
          arabic={script ? script.ayahs[at.ayah - 1] : ayahForDisplay(g)}
          quran={{ fontFamily: type.fontFamily }}
          layer={shown ?? null}
          layerState={!quranApiConfigured() ? "unavailable" : here?.qf ? "ready" : here ? "error" : "loading"}
          translationName={translationName(translationId)}
          memorized={memorized}
          understood={maps.understood[g] === 1}
          bookmarked={bookmarks.includes(g)}
          onMemorized={() => {
            if (memorized) return setAyah(g, "memorized", false);
            const range = markMemorized(at.surah, at.ayah, at.ayah);
            if (!range) return;
            /* The test is its own sheet: close the card first, or it cannot open over it. */
            onClose();
            setTimeout(() => setTest(range), 400);
          }}
          onUnderstood={() => setAyah(g, "understood", maps.understood[g] !== 1)}
          onBookmark={() => toggleBookmark(g)}
          onRecite={
            canRecite()
              ? () => {
                  const p = passageFrom(at.surah, at.ayah, maps.memorized);
                  onClose();
                  router.push(`/recite?surah=${at.surah}&from=${p.from}&to=${p.to}`);
                }
              : undefined
          }
        />
      ) : null}
    </>
  );
}
