/*
  One-word searches answered from the Quran itself (owner, 15 Dec: "owl" took
  seconds, and the AI then claimed Al-Kahf mentions an owl; "spider" came back
  as 9:40, when the spider is 29:41).

  The server keeps one English translation in memory (Sahih International,
  Quran Foundation id 20, one call of about 1 MB, loaded once per server
  instance) and looks a single word up in it. Plurals and simple endings meet
  ("spiders", "bee", "zakat" and "zakah"), and a word typed slightly wrong
  meets the word it was meant to be ("spidr", "pateince").

  The AI is not asked when the word appears in up to MAX_PLACES ayahs: those
  ayahs are the answer, in order, and nothing can be invented. A word that
  appears far more often ("mercy", "prayer") is a topic and goes to the AI as
  before. A word that appears nowhere is said plainly: no ayah uses it in the
  English translation. That is all it claims; the Arabic or another
  translation may still word it differently.
*/

export type WordAyah = { key: string; text: string };
export type WordIndex = { words: Map<string, string[]>; vocab: string[] };
/* `topic`: the word was misspelled, and what it was meant to be is a topic, not a few ayahs. */
export type WordHit = { word: string; corrected: boolean; keys: string[]; topic?: boolean };

export const MAX_PLACES = 20;

/* Letters only, accents folded ("Allāh" is "allah"), so the text and the typed word meet. */
export function wordsOf(text: string): string[] {
  return text
    .replace(/<sup[^>]*>.*?<\/sup>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 2);
}

export function buildIndex(ayahs: WordAyah[]): WordIndex {
  const words = new Map<string, string[]>();
  for (const a of ayahs) {
    for (const w of new Set(wordsOf(a.text))) {
      const list = words.get(w);
      if (list) list.push(a.key);
      else words.set(w, [a.key]);
    }
  }
  return { words, vocab: [...words.keys()] };
}

/* Words that are never a search on their own. */
const SKIP = new Set(
  "the and for with about from that this what when where which who why how are was were you your his her their our quran verse verses ayah ayat surah allah god lord islam muslim please help".split(" "),
);

/*
  Arabic words people search by ("salah", "sabr", "jannah"). The English
  translation words them in English, and a spelling fix would turn "salah"
  into the prophet Salih, so they are never looked up or corrected here; the
  AI answers them as before.
*/
const TERMS = new Set(
  "salah salat salaah namaz sabr saber shukr dua duaa dhikr zikr iman imaan eman deen din jannah jannat jahannam jahanam akhirah akhira aakhirah dunya duniya taqwa tawbah tawba taubah tawakkul tawakul shirk kufr nifaq nafs ruh rooh qalb rizq barakah barakat sadaqah sadaqa zakah zakat zakaat hajj umrah wudu wudhu ghusl sujood sujud ruku qiblah qibla ummah sunnah hadith fitnah fitna haram halal makruh riba hijab niqab nikah talaq khula mahr iddah ihsan ikhlas ikhlaas tawheed tawhid aqeedah aqidah sharia shariah fiqh jihad shaheed shahid shaytan shaitan shaytaan iblis malaika malaikah jibreel jibril mikail israfil qiyamah qiyamat mizan sirat siraat barzakh qadr qadar taqdeer ramadan ramadhan sawm siyam suhoor iftar laylatul eid jummah jumuah khutbah masjid mosque kaaba kabah makkah mecca madinah medina quran tafsir tajweed hifz hafiz ayah surah juz".split(" "),
);

/* Surah names, spelled loosely: answered by the app's own surah match and the AI, never as a word. */
const SURAH_NAMES = new Set(
  "alfaatiha faatiha albaqara baqara aaliimraan annisaa nisaa almaaida maaida alanaam anaam alaraaf araaf alanfaal anfaal attawba tawba yunus hud yusuf arrad rad ibrahim alhijr hijr annahl nahl alisraa israa alkahf kahf maryam taahaa alanbiyaa anbiyaa alhajj hajj almuminoon muminoon annoor noor alfurqaan furqaan ashshuaraa shuaraa annaml naml alqasas qasas alankaboot ankaboot arroom room luqman assajda sajda alahzaab ahzaab saba faatir yaseen yasin assaaffaat saaffaat saad azzumar zumar alghaafir ghaafir fussilat ashshura shura azzukhruf zukhruf addukhaan dukhaan aljaathiya jaathiya alahqaf ahqaf muhammad alfath fath alhujuraat hujuraat qaaf adhdhaariyat dhaariyat attur tur annajm najm alqamar qamar arrahmaan rahmaan alwaaqia waaqia alhadid hadid almujaadila mujaadila alhashr hashr almumtahana mumtahana assaff saff aljumua jumua almunaafiqoon munaafiqoon attaghaabun taghaabun attalaaq talaaq attahrim tahrim almulk mulk alqalam qalam alhaaqqa haaqqa almaaarij maaarij nooh aljinn jinn almuzzammil muzzammil almuddaththir muddaththir alqiyaama qiyaama alinsaan insaan almursalaat mursalaat annaba naba annaaziaat naaziaat abasa attakwir takwir alinfitaar infitaar almutaffifin mutaffifin alinshiqaaq inshiqaaq alburooj burooj attaariq taariq alalaa alaa alghaashiya ghaashiya alfajr fajr albalad balad ashshams shams allail lail layl addhuhaa dhuhaa duha ashsharh sharh attin tin alalaq alaq alqadr qadr albayyina bayyina azzalzala zalzala alaadiyaat aadiyaat alqaaria qaaria attakaathur takaathur alasr asr alhumaza humaza alfil fil quraish quraysh almaaun maaun alkawthar kawthar alkaafiroon kaafiroon annasr nasr almasad masad alikhlaas ikhlaas alfalaq falaq annaas naas"
    .split(" ")
    .map(fold),
);
function fold(w: string): string {
  return w.replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u").replace(/ii/g, "i");
}

/* True when the words are a surah's name and nothing else ("al kahf", "yaseen", "yusuf"). */
export function isSurahName(q: string): boolean {
  const w = fold(q.trim().replace(/^the /, "").replace(/[\s-]/g, ""));
  return /^[a-z]{2,20}$/.test(w) && (SURAH_NAMES.has(w) || SURAH_NAMES.has(fold(`al${w}`)));
}

/* The one word searched, or null when the search is not a single plain word (or names a surah). */
export function singleWord(q: string): string | null {
  const w = q.trim().replace(/^(?:the|a|an) /, "");
  if (!/^[a-z]{3,20}$/.test(w) || SKIP.has(w) || TERMS.has(w)) return null;
  if (SURAH_NAMES.has(fold(w)) || SURAH_NAMES.has(fold(`al${w}`))) return null;
  return w;
}

/* The forms a word may take in the text: "spider", "spiders", "flies" and "fly", "zakat" and "zakah". */
export function forms(w: string): string[] {
  const out = new Set([w]);
  out.add(`${w}s`);
  out.add(`${w}es`);
  if (w.endsWith("y")) out.add(`${w.slice(0, -1)}ies`);
  if (w.endsWith("ies")) out.add(`${w.slice(0, -3)}y`);
  /* "boxes" is "box", but "bees" is not "be". */
  if (/(?:s|x|z|ch|sh)es$/.test(w)) out.add(w.slice(0, -2));
  if (w.endsWith("s") && !w.endsWith("ss")) out.add(w.slice(0, -1));
  if (w.endsWith("at")) out.add(`${w.slice(0, -2)}ah`);
  if (w.endsWith("ah")) out.add(`${w.slice(0, -2)}at`);
  return [...out].filter((f) => f.length >= 3);
}

function keysFor(index: WordIndex, w: string): string[] {
  const seen = new Set<string>();
  for (const f of forms(w)) for (const k of index.words.get(f) ?? []) seen.add(k);
  return [...seen].sort(byPlace);
}

function byPlace(a: string, b: string): number {
  const [s1, a1] = a.split(":").map(Number);
  const [s2, a2] = b.split(":").map(Number);
  return s1 - s2 || a1 - a2;
}

/* Edit distance, giving up past `max`; a swap of two letters counts as one. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i++) {
    rows.push(new Array<number>(b.length + 1).fill(0));
    rows[i][0] = i;
  }
  for (let j = 0; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let best = max + 1;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, rows[i - 2][j - 2] + 1);
      rows[i][j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
  }
  return rows[a.length][b.length];
}

/*
  One letter typed for another counts as a slip only between keys that touch
  on a keyboard, or two vowels ("spyder"): "boxes" is a word, not "bones".
*/
const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const SHIFT = [0, 0.5, 1.5];
function keyAt(c: string): [number, number] | null {
  for (let r = 0; r < ROWS.length; r++) {
    const i = ROWS[r].indexOf(c);
    if (i >= 0) return [r, i + SHIFT[r]];
  }
  return null;
}
function nearKeys(a: string, b: string): boolean {
  if ("aeiouy".includes(a) && "aeiouy".includes(b)) return true;
  const x = keyAt(a);
  const y = keyAt(b);
  return !!x && !!y && Math.abs(x[0] - y[0]) <= 1 && Math.abs(x[1] - y[1]) <= 1;
}
function likelySlip(typed: string, word: string): boolean {
  if (typed.length !== word.length) return true;
  const diff: number[] = [];
  for (let i = 0; i < typed.length; i++) if (typed[i] !== word[i]) diff.push(i);
  /* Two letters swapped. */
  if (diff.length === 2 && diff[1] === diff[0] + 1 && typed[diff[0]] === word[diff[1]] && typed[diff[1]] === word[diff[0]]) return true;
  return diff.every((i) => nearKeys(typed[i], word[i]));
}

/*
  The word as meant: itself when the text has it, else the closest word the
  text does have (one letter off from five letters, two from eight), the more
  common one when two are as close. Short words are never corrected: "owl" is
  not "own".
*/
export function lookup(index: WordIndex, w: string): WordHit {
  const keys = keysFor(index, w);
  if (keys.length > 0 || w.length < 5) return { word: w, corrected: false, keys };
  const max = w.length >= 8 ? 2 : 1;
  let best: { word: string; d: number; same: boolean; n: number } | null = null;
  for (const v of index.vocab) {
    if (v.length < 4) continue;
    const d = distance(w, v, max);
    if (d > max || !likelySlip(w, v)) continue;
    const n = index.words.get(v)!.length;
    /* Closest first, then the same length ("camle" is "camel", not "came"), then the more common. */
    const same = v.length === w.length;
    if (!best || d < best.d || (d === best.d && (same !== best.same ? same : n > best.n))) best = { word: v, d, same, n };
  }
  if (!best) return { word: w, corrected: false, keys: [] };
  /* A fix counts only when it lands on a few ayahs: "spidr" is "spider". A
     misspelled topic ("forgivnes") is left as typed for the AI, which reads
     through the typo better than a nearest word ("forgives") does. */
  const fixed = keysFor(index, best.word);
  if (fixed.length > MAX_PLACES) return { word: w, corrected: false, keys: [], topic: true };
  return { word: best.word, corrected: true, keys: fixed };
}

/* The answer for a word found in up to MAX_PLACES ayahs. */
export function wordLine(word: string, n: number): string {
  const w = word.charAt(0).toUpperCase() + word.slice(1);
  return n === 1 ? `"${w}" appears in one ayah` : `"${w}" appears in ${n} ayahs`;
}
export function missingLine(word: string): string {
  return `No ayah uses the word "${word}" in the English translation`;
}
/* A word no ayah uses, with places the AI found close in meaning (checked against the
   Arabic). Says nothing about the word itself, which may be a typo ("spidr"). */
export function nearLine(_word: string): string {
  return "Places close in meaning";
}
