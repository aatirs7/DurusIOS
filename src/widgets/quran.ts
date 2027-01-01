import { creditMaps, lostOn } from "@/quran/credit";
import { translationName } from "@/quran/qf";
import { loadVerseTranslations } from "@/quran/remote";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, globalIndex } from "@/quran/text";
import { DAILY } from "@/quran/whyAyah";
import { writtenFor } from "@/quran/written";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";

import { dayNumber } from "./hadith";

/* What the ayah of the day and the memorization map widgets show, as plain data (src/widgets/sync.ts sends it). */

/* Marks above and below the letters: they take no width. */
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const MONTH = 30;
/* The translation is Quran Foundation's and is asked for again each week. */
const WITH_ENGLISH = 7;

export async function ayahTimeline(now: number): Promise<{ date: Date; props: object }[]> {
  const d = new Date(now);
  const id = writtenFor(usePrefs.getState());
  const days = Array.from({ length: MONTH }, (_, k) => {
    const date = k === 0 ? d : new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);
    const [surah, ayah] = DAILY[dayNumber(date) % DAILY.length];
    return { date, surah, ayah };
  });
  const keys = days.slice(0, WITH_ENGLISH).map((x) => `${x.surah}:${x.ayah}`);
  const english = await loadVerseTranslations(keys, id).catch(() => ({}) as Record<string, string>);
  return days.map(({ date, surah, ayah }, k) => {
    const ar = ayahForDisplay(globalIndex(surah, ayah));
    const en = k < WITH_ENGLISH ? english[`${surah}:${ayah}`] : undefined;
    return {
      date,
      props: {
        ar,
        letters: ar.replace(MARKS, "").length,
        name: `${SURAHS[surah - 1].en} ${surah}:${ayah}`,
        link: `durus://surah/${surah}?ayah=${ayah}`,
        ...(en ? { en, by: translationName(id) } : {}),
      },
    };
  });
}

function mapAt(now: number): object {
  const st = useQuranStatus.getState();
  const { memorized } = creditMaps(st.events, st.passedAt ?? {}, now);
  let surahs = 0;
  let ayahs = 0;
  const cells = SURAHS.map((x) => {
    let n = 0;
    for (let i = x.start; i < x.start + x.ayahs; i++) n += memorized[i];
    ayahs += n;
    if (n === x.ayahs) surahs++;
    return n === 0 ? 0 : Math.max(0.05, Math.round((n / x.ayahs) * 20) / 20);
  });
  return { cells, surahs, ayahs };
}

/* Now, and each day in the month ahead on which a mark runs out (src/quran/credit.ts). */
export function mapTimeline(now: number): { date: Date; props: object }[] {
  const ends = new Set<number>();
  for (const at of new Set(Object.values(useQuranStatus.getState().passedAt ?? {}))) {
    const lost = lostOn(at);
    if (lost > now && lost < now + MONTH * 86_400_000) ends.add(lost);
  }
  const days = [...ends].sort((a, b) => a - b).slice(0, 10);
  const out = [now, ...days].map((at) => ({ date: new Date(at), props: mapAt(at) }));
  /* creditMaps keeps the last day asked for: leave it on today. */
  mapAt(now);
  return out;
}
