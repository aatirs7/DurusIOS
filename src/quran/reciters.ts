import { PAGES, pageOf } from "./pages";
import { SURAHS } from "./tanzil";

/*
  The reciters to choose from (owner, 17 Dec), by Quran Foundation's id. Each
  has every ayah and almost every surah as one recording with the times of its
  words; all 114 of each were measured first (server/qf.ts RECORDED). `gb`:
  the size of the whole Quran in that voice, for someone deciding to keep it.
*/
/*
  `cut`: this voice comes only as whole surahs, so one ayah is played as its
  part of the surah's recording (src/quran/listen.ts). `mp3quran`: from
  mp3quran.net, as Quran Foundation does not have him (server/qf.ts MP3QURAN).
*/
export type Reciter = { id: number; name: string; gb: string; cut?: true; mp3quran?: true };
export const DEFAULT_RECITER = 7;
export const RECITERS: readonly Reciter[] = [
  { id: 7, name: "Mishari Rashid al-Afasy", gb: "1.7" },
  { id: 3, name: "Abdur-Rahman as-Sudais", gb: "1.7" },
  { id: 159, name: "Maher al-Muaiqly", gb: "1.4", cut: true },
  { id: 174, name: "Yasser al-Dosari", gb: "1.1", cut: true },
  { id: 10254, name: "Badr al-Turki", gb: "2.2", cut: true, mp3quran: true },
  { id: 10, name: "Sa'ud ash-Shuraym", gb: "1.1" },
  { id: 6, name: "Mahmoud Khalil al-Husary", gb: "1.2" },
  { id: 9, name: "Mohamed Siddiq al-Minshawi", gb: "1.7" },
  { id: 2, name: "AbdulBaset AbdulSamad", gb: "2.6" },
];
const of = (id: number) => RECITERS.find((r) => r.id === id);
/*
  Who fills in where a recording is missing in the chosen voice and cannot be
  had any other way (owner, 17 Dec). Both have every ayah.
*/
export const standInFor = (id: number) => (id === DEFAULT_RECITER ? 9 : DEFAULT_RECITER);
export const isCut = (id: number) => of(id)?.cut === true;
export const reciterName = (id: number) => of(id)?.name ?? "the reciter";
/* About how large one surah is in a voice, by its share of the mushaf's pages. */
export function surahSize(surah: number, id: number): string {
  const m = SURAHS[surah - 1];
  const pages = pageOf(m.start + m.ayahs - 1) - pageOf(m.start) + 1;
  const mb = (Number(of(id)?.gb ?? "1.7") * 1000 * pages) / PAGES;
  return `${pages <= 1 ? "under" : "about"} ${Math.ceil(mb)} MB`;
}
export const reciterSize = (id: number) => `${of(id)?.gb ?? "1.7"} GB`;
