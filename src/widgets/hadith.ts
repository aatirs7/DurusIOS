/*
  The daily hadith for the Lock Screen widget (owner, 18 Dec): one very short
  saying of the Prophet, peace be upon him, each day.

  NEEDS A FINAL CHECK BY A PERSON OF KNOWLEDGE BEFORE RELEASE. The list was
  put together by a program, not a scholar.

  How it was made, so the check has something to stand on:
  - Every entry is from Sahih al-Bukhari or Sahih Muslim, with its number in
    the numbering sunnah.com uses, and the page it was read from.
  - The English is the wording printed on that page on 17 Dec 2026, letter
    for letter: a whole hadith when it is short, otherwise one complete
    sentence or clause of it. Nothing is joined, summarised or reworded. The
    only changes are a capital first letter and a closing full stop, and the
    narrator's name and "The Prophet said" are left off.
  - A program checked that each text stands on its page word for word and
    that the page's own reference line matches.
  - Kept out: anything on rulings, anything that could be misread without
    its setting, and anything longer than a Lock Screen can hold.

  - Tone (owner, 19 Dec: "lighter tones ... happier type hadiths"): hopeful
    and warm. Seven sterner sayings were taken out that day (on oppression,
    suspicion, and those without mercy or faith); no phone had shown the
    list yet, so the order could still change.

  From now on add to the end only, and only the same way. The widget shows
  these in turn by date (pickHadith below), so every phone shows the same
  one each day.
*/
export type Hadith = { text: string; source: string; url: string };

export const HADITHS: readonly Hadith[] = [
  { text: "The reward of deeds depends upon the intentions.", source: "Bukhari 1", url: "https://sunnah.com/bukhari:1" },
  { text: "Charity does not decrease wealth.", source: "Muslim 2588", url: "https://sunnah.com/muslim:2588" },
  { text: "None of you will have faith till he wishes for his (Muslim) brother what he likes for himself.", source: "Bukhari 13", url: "https://sunnah.com/bukhari:13" },
  { text: "Do not become angry.", source: "Bukhari 6116", url: "https://sunnah.com/bukhari:6116" },
  { text: "The best among you (Muslims) are those who learn the Qur'an and teach it.", source: "Bukhari 5027", url: "https://sunnah.com/bukhari:5027" },
  { text: "Cleanliness is half of faith.", source: "Muslim 223", url: "https://sunnah.com/muslim:223" },
  { text: "A Muslim is the one who avoids harming Muslims with his tongue and hands.", source: "Bukhari 10", url: "https://sunnah.com/bukhari:10" },
  { text: "There are two blessings that many people are deceived into losing: health and free time.", source: "Bukhari 6412", url: "https://sunnah.com/bukhari:6412" },
  { text: "The Religion is sincerity.", source: "Muslim 55a", url: "https://sunnah.com/muslim:55a" },
  { text: "The strong is the one who controls himself while in anger.", source: "Bukhari 6114", url: "https://sunnah.com/bukhari:6114" },
  { text: "Make things easy for the people, and do not make it difficult for them.", source: "Bukhari 6125", url: "https://sunnah.com/bukhari:6125" },
  { text: "The most beloved deed to Allah is the most regular and constant even if it were little.", source: "Bukhari 6464", url: "https://sunnah.com/bukhari:6464" },
  { text: "Kindness is not to be found in anything but that it adds to its beauty.", source: "Muslim 2594a", url: "https://sunnah.com/muslim:2594a" },
  { text: "Be in this world as if you were a stranger or a traveler.", source: "Bukhari 6416", url: "https://sunnah.com/bukhari:6416" },
  { text: "Anybody who believes in Allah and the Last Day should talk what is good or keep quiet.", source: "Bukhari 6018", url: "https://sunnah.com/bukhari:6018" },
  { text: "Strange are the ways of a believer for there is good in every affair of his.", source: "Muslim 2999", url: "https://sunnah.com/muslim:2999" },
  { text: "Truthfulness leads to righteousness, and righteousness leads to Paradise.", source: "Bukhari 6094", url: "https://sunnah.com/bukhari:6094" },
  { text: "Verily, Allah is Graceful and He loves Grace.", source: "Muslim 91a", url: "https://sunnah.com/muslim:91a" },
  { text: "The best amongst you are those who have the best manners and character.", source: "Bukhari 3559", url: "https://sunnah.com/bukhari:3559" },
  { text: "To remove a harmful thing from the way is also Sadaqa.", source: "Bukhari 2989", url: "https://sunnah.com/bukhari:2989" },
  { text: "If Allah wants to do good to a person, He makes him comprehend the religion.", source: "Bukhari 71", url: "https://sunnah.com/bukhari:71" },
  { text: "One who guides to something good has a reward similar to that of its doer.", source: "Muslim 1893a", url: "https://sunnah.com/muslim:1893a" },
  { text: "Nobody can be given a blessing better and greater than patience.", source: "Bukhari 1469", url: "https://sunnah.com/bukhari:1469" },
  { text: "Allah is kind and lenient and likes that one should be kind and lenient in all matters.", source: "Bukhari 6927", url: "https://sunnah.com/bukhari:6927" },
  { text: "Virtue is a kind disposition.", source: "Muslim 2553a", url: "https://sunnah.com/muslim:2553a" },
  { text: "Whoever fulfilled the needs of his brother, Allah will fulfill his needs.", source: "Bukhari 2442", url: "https://sunnah.com/bukhari:2442" },
  { text: "The nearest a servant comes to his Lord is when he is prostrating himself.", source: "Muslim 482", url: "https://sunnah.com/muslim:482" },
  { text: "Modesty is a branch of faith.", source: "Muslim 35b", url: "https://sunnah.com/muslim:35b" },
  { text: "Allah is Good and He therefore, accepts only that which is good.", source: "Muslim 1015", url: "https://sunnah.com/muslim:1015" },
  { text: "Allah is at the back of a servant so long as the servant is at the back of his brother.", source: "Muslim 2699a", url: "https://sunnah.com/muslim:2699a" },
  { text: "Convey (my teachings) to the people even if it were a single sentence.", source: "Bukhari 3461", url: "https://sunnah.com/bukhari:3461" },
  { text: "Verily Allah has enjoined goodness to everything.", source: "Muslim 1955a", url: "https://sunnah.com/muslim:1955a" },
  { text: "There is no disease that Allah has created, except that He also has created its treatment.", source: "Bukhari 5678", url: "https://sunnah.com/bukhari:5678" },
  { text: "A faithful believer to a faithful believer is like the bricks of a wall, enforcing each other.", source: "Bukhari 481", url: "https://sunnah.com/bukhari:481" },
  /* Added 19 Dec (owner: lighter, happier sayings), checked word for word against the saved sunnah.com pages by a script. */
  { text: "Everyone will be with those whom he loves.", source: "Bukhari 6168", url: "https://sunnah.com/bukhari:6168" },
  { text: "Every act of goodness is sadaqa.", source: "Muslim 1005", url: "https://sunnah.com/muslim:1005" },
  { text: "Feed the hungry, visit the sick, and set free the captives.", source: "Bukhari 5649", url: "https://sunnah.com/bukhari:5649" },
  { text: "Feed the people, and greet those whom you know and those whom you do not know.", source: "Bukhari 6236", url: "https://sunnah.com/bukhari:6236" },
  { text: "There is a reward for service to every living animal.", source: "Muslim 2244", url: "https://sunnah.com/muslim:2244" },
  { text: "Verily, you are calling One who is All-Hearing (and) Near to you and is with you.", source: "Muslim 2704a", url: "https://sunnah.com/muslim:2704a" },
  { text: "Verily, Allah does not treat a believer unjustly in regard to his virtues.", source: "Muslim 2808a", url: "https://sunnah.com/muslim:2808a" },
  { text: "Every utterance of Allah's glorification is an act of charity.", source: "Muslim 720", url: "https://sunnah.com/muslim:720" },
  { text: "Modesty brings forth nothing but goodness.", source: "Muslim 37a", url: "https://sunnah.com/muslim:37a" },
  { text: "No calamity befalls a Muslim but that Allah expiates some of his sins because of it.", source: "Bukhari 5640", url: "https://sunnah.com/bukhari:5640" },
  { text: "When you prepare the broth, add water to that and give that (as a present) to your neighbour.", source: "Muslim 2625b", url: "https://sunnah.com/muslim:2625b" },
  { text: "Food for two persons suffices three persons and food for three persons suffices four persons.", source: "Muslim 2058", url: "https://sunnah.com/muslim:2058" },
];

/* What the widget is handed for one day. */
export type HadithProps = { text: string; source: string };

const DAY_MS = 86_400_000;

/* The calendar day on this phone, as a count of days: the same number on every phone showing that date. */
export function dayNumber(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}

/* The day's hadith: by date alone, so every phone shows the same one, and never out of range. */
export function pickHadith(d: Date, list: readonly Hadith[] = HADITHS): Hadith {
  const n = list.length;
  return list[((dayNumber(d) % n) + n) % n];
}

/*
  Today's hadith now, then the next one at each local midnight. The widget
  can only show what the app last handed it, so this reaches a month ahead;
  it is written again whenever the app is opened on a new day.
*/
export function hadithTimeline(now: number, days = 30): { date: Date; props: HadithProps }[] {
  const start = new Date(now);
  const out: { date: Date; props: HadithProps }[] = [];
  for (let k = 0; k < days; k++) {
    const date = k === 0 ? start : new Date(start.getFullYear(), start.getMonth(), start.getDate() + k, 0, 0, 0);
    const h = pickHadith(date);
    out.push({ date, props: { text: h.text, source: h.source } });
  }
  return out;
}
