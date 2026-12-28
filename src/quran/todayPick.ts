import { SURAHS } from "./tanzil";
import { DAILY } from "./whyAyah";

/*
  Something small for today, on the chip above the search. On Friday, Al
  Kahf; any other day, one well loved ayah, the same all day and another
  tomorrow, by the phone's own date.
*/
export function todayPick(d: Date): { label: string; surah: number; ayah?: number } {
  if (d.getDay() === 5) return { label: "It's Friday: read Al Kahf", surah: 18 };
  const day = Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000);
  const [surah, ayah] = DAILY[day % DAILY.length];
  return { label: `Today's ayah: ${SURAHS[surah - 1].en} ${surah}:${ayah}`, surah, ayah };
}
