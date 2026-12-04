/*
  Answers common searches ahead of time. npx tsx server/warm-ask.ts

  Asks Gemini (free tier, paced well under its per minute limit) each
  question below that is not already in ask-book.ts, and writes the answers
  to server/ask-book.ts and the durus-web copy. Safe to stop and run again:
  it picks up where it left off. Add questions to the list and rerun.
*/
import { readFileSync, writeFileSync } from "node:fs";

import { ask, normalizeQuery, type AskAnswer } from "./ask";
import { BOOK } from "./ask-book";

export const QUESTIONS: string[] = [
  /* Feelings */
  "i feel sad", "im sad", "sadness", "i feel depressed", "depression", "im depressed", "i feel lonely", "loneliness", "im lonely",
  "i feel anxious", "anxiety", "im anxious", "worry", "im worried", "stress", "im stressed", "i feel hopeless", "hopelessness",
  "i feel lost", "im lost", "i feel empty", "i feel guilty", "guilt", "i feel worthless", "i feel broken", "heartbreak", "heartbroken",
  "i feel angry", "anger", "im angry", "jealousy", "envy", "i feel jealous", "fear", "im scared", "i feel afraid", "afraid of death",
  "im bored", "boredom", "i feel tired", "im tired", "exhausted", "burnout", "i feel overwhelmed", "overwhelmed", "i feel weak",
  "i feel happy", "happiness", "joy", "gratitude", "im grateful", "thankful", "i feel blessed", "contentment", "peace of mind",
  "inner peace", "calm", "i cant sleep", "insomnia", "i feel unloved", "nobody understands me", "i feel ashamed", "shame",
  "regret", "i regret", "i feel stuck", "confused", "im confused", "doubt", "i have doubts about my faith", "weak iman",
  "low iman", "my iman is low", "i feel far from allah", "i feel distant from god", "i want to be closer to allah",
  "i feel like giving up", "giving up", "motivation", "i need motivation", "self worth", "confidence", "insecurity",
  "pride", "arrogance", "humility", "i feel betrayed", "betrayal", "i was hurt", "someone hurt me", "i feel rejected",
  "homesick", "missing someone", "nostalgia", "i feel ungrateful", "i feel numb", "panic", "overthinking", "i overthink",
  /* Life */
  "my mom is sick", "my dad is sick", "sickness", "illness", "healing", "cure", "someone died", "death of a loved one",
  "my mother died", "my father died", "grief", "loss", "losing a child", "miscarriage", "divorce", "marriage", "getting married",
  "finding a spouse", "spouse", "husband and wife", "love", "family problems", "parents", "honoring parents", "children",
  "raising children", "having a baby", "pregnancy", "infertility", "siblings", "friendship", "bad friends", "good company",
  "money problems", "debt", "poverty", "rizq", "provision", "wealth", "job", "lost my job", "unemployment", "work", "career",
  "exams", "studying", "seeking knowledge", "school", "success", "failure", "i failed", "starting something new", "decision",
  "making a decision", "istikhara", "travel", "moving to a new place", "hardship", "trials", "tests from allah",
  "why does allah test us", "difficult times", "ease after hardship", "patience", "sabr", "being patient", "waiting",
  "injustice", "oppression", "being wronged", "revenge", "forgiving others", "forgiveness", "neighbors", "orphans",
  "the poor", "charity", "helping others", "kindness", "the elderly", "old age", "youth", "time", "wasting time",
  "social media", "addiction", "temptation", "lust", "lowering the gaze", "anger management", "backbiting", "gossip",
  "lying", "honesty", "trust", "keeping promises", "justice", "speaking the truth", "good manners", "character",
  /* Faith and worship */
  "repentance", "tawbah", "i sinned", "forgive my sins", "will allah forgive me", "mercy of allah", "allahs mercy",
  "hope", "tawakkul", "trust in allah", "relying on allah", "dua", "prayer", "salah", "how to pray", "khushu",
  "focus in prayer", "fajr", "night prayer", "tahajjud", "fasting", "ramadan", "laylatul qadr", "night of power",
  "zakat", "hajj", "umrah", "the kaaba", "dhikr", "remembrance of allah", "remembering allah", "tasbih", "istighfar",
  "sincerity", "ikhlas", "taqwa", "god consciousness", "iman", "faith", "belief", "tawheed", "oneness of allah",
  "shirk", "names of allah", "who is allah", "allah is near", "allah hears", "ayat al kursi", "the throne verse",
  "surah for protection", "protection", "evil eye", "black magic", "jinn", "shaytan", "satan", "whispers of shaytan",
  "waswasa", "angels", "the soul", "the unseen", "qadr", "destiny", "predestination", "free will", "purpose of life",
  "why are we here", "why did allah create us", "worship", "the quran", "reading quran", "reflecting on the quran",
  "memorizing quran", "the prophet muhammad", "loving the prophet", "salawat", "following the sunnah", "the sunnah",
  "knowledge", "wisdom", "the heart", "purifying the heart", "hearts find rest", "contentment of the heart",
  "the world", "dunya", "this world is temporary", "materialism", "the akhirah", "the hereafter", "death",
  "the grave", "day of judgement", "resurrection", "the scale", "accountability", "paradise", "jannah",
  "description of jannah", "hell", "jahannam", "the fire", "intercession", "seeing allah", "the bridge",
  "signs of the last day", "end of times", "dajjal", "gog and magog",
  /* Creation and signs */
  "creation", "creation of the universe", "creation of man", "adam", "the stars", "the moon", "the sun", "night and day",
  "rain", "the sea", "mountains", "the earth", "animals", "bees", "ants", "birds", "camels", "plants", "water",
  "embryo", "human development", "signs of allah", "nature", "science in the quran", "the sky",
  /* Prophets and stories */
  "story of yusuf", "yusuf", "musa", "musa and pharaoh", "pharaoh", "musa and khidr", "ibrahim", "ibrahim and ismail",
  "ibrahim breaks the idols", "the sacrifice", "nuh", "noahs ark", "the flood", "isa", "jesus", "birth of isa", "maryam",
  "mary", "yunus", "jonah", "the whale", "ayyub", "patience of ayyub", "sulaiman", "solomon", "dawud", "david",
  "lut", "people of lut", "hud", "ad", "salih", "thamud", "the she camel", "shuayb", "madyan", "zakariya", "yahya",
  "ismail", "ishaq", "yaqub", "idris", "dhul kifl", "luqman", "luqman advice to his son", "dhul qarnayn",
  "people of the cave", "ashab al kahf", "qarun", "haman", "the people of the garden", "the two gardens",
  "the elephant", "people of the elephant", "habil and qabil", "cain and abel", "iblis", "iblis refuses to bow",
  "adam and eve", "the queen of sheba", "bilqis", "talut and jalut", "david and goliath", "the cow", "bani israil",
  "children of israel", "the golden calf", "samiri", "the sabbath breakers", "prophets", "stories of the prophets",
  /* The Prophet's time */
  "battle of badr", "battle of uhud", "what happened at the battle of uhud", "battle of the trench", "battle of hunayn",
  "tabuk", "the hijrah", "migration to madinah", "the night journey", "isra and miraj", "the cave of thawr",
  "abu bakr", "the companions", "story of the companions", "the ansar", "the muhajirun", "aisha", "the slander against aisha",
  "wives of the prophet", "khadijah", "abu lahab", "treaty of hudaybiyyah", "conquest of makkah", "the hypocrites",
  "munafiqun", "the first revelation", "iqra", "the people of the book", "jews and christians",
  /* Surahs people look for */
  "surah yasin", "surah rahman", "surah mulk", "surah kahf", "surah waqiah", "surah fatiha", "al fatiha",
  "last two verses of baqarah", "the three quls", "surah ikhlas", "surah falaq", "surah nas", "surah duha",
  "surah sharh", "surah asr", "surah maryam", "surah yusuf", "surah taha", "surah nur", "surah hujurat",
  "surah luqman", "surah ar rad", "surah ibrahim",
  /* Rulings: the answer points to places and says to ask a scholar */
  "is music haram", "is music allowed", "is smoking haram", "is alcohol haram", "is gambling haram", "interest", "riba",
  "is mortgage haram", "hijab", "modesty", "pork", "halal food", "inheritance", "polygamy", "dating", "is dating haram",
  "tattoos", "is it haram", "can i marry a christian", "women in islam", "rights of women", "rights of husband",
  "jihad", "war", "peace", "killing", "suicide", "abortion", "slavery", "freedom of religion", "no compulsion in religion",
];

const env: Record<string, string> = {};
for (const line of readFileSync(new URL("./.env.local", import.meta.url), "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const HEAD = `/*
  Answers to common searches, made ahead of time by server/warm-ask.ts.
  Generated: do not edit by hand. Run the script again to add questions.
*/
import type { AskAnswer } from "./ask";

export const BOOK: Record<string, AskAnswer> = `;

function save(book: Record<string, AskAnswer>) {
  const sorted = Object.fromEntries(Object.entries(book).sort(([a], [b]) => a.localeCompare(b)));
  const body = HEAD + JSON.stringify(sorted, null, 1) + ";\n";
  writeFileSync(new URL("./ask-book.ts", import.meta.url), body);
  writeFileSync(new URL("../../durus-web/lib/quran/ask-book.ts", import.meta.url), "/* COPY of DurusIOS server/ask-book.ts. */\n" + body);
}

async function main() {
  const book: Record<string, AskAnswer> = { ...BOOK };
  const todo = [...new Set(QUESTIONS.map(normalizeQuery))].filter((q) => !book[q]);
  console.log(`${Object.keys(book).length} in the book, ${todo.length} to ask`);
  const genv = { GEMINI_API_KEY: env.GEMINI_API_KEY, GEMINI_MODEL: env.GEMINI_MODEL, GEMINI_DAILY_CAP: "100000" };
  let n = 0;
  for (const q of todo) {
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const a = await ask(q, genv);
        if (a.results.length > 0) book[q] = a;
        console.log(`${a.results.length > 0 ? "ok   " : "empty"} ${q} (${a.results.length})`);
        break;
      } catch (e) {
        console.log(`wait  ${q}: ${(e as Error).message}`);
        await wait(62_000);
      }
    }
    if (++n % 10 === 0) save(book);
    await wait(4500);
  }
  save(book);
  console.log(`done: ${Object.keys(book).length} in the book`);
}

void main();
