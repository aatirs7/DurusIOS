import type { GuideId, GuideStep } from "@/lib/guide";

/*
  What each page's guide points at, in order, one plain line each. A step
  whose control is not on screen (no recitation engine on this phone, no
  last read yet, the list scrolled) is left out, so the guide only ever
  shows what is really there. The names match spot("...") in the pages.
*/
export const GUIDES: Record<GuideId, readonly GuideStep[]> = {
  search: [
    { spot: "search.bar", line: "Type a surah, an ayah like 2:255, a topic, or how you feel. Durus finds the ayahs that fit." },
    { spot: "search.recite", line: "Recite an ayah out loud and Durus finds where it is.", gesture: "tap" },
    { spot: "search.mic", line: "Or say what you are looking for.", gesture: "tap" },
    { spot: "search.today", line: "An ayah for today. Tap to read it.", gesture: "tap" },
    { spot: "search.continue", line: "Pick up where you stopped reading.", gesture: "tap" },
  ],
  read: [
    { spot: "read.find", line: "Find a surah by name or number, or go straight to an ayah like 2:255." },
    { spot: "read.resume", line: "Where you left off, kept for you.", gesture: "tap" },
    { spot: "read.by", line: "See the Quran surah by surah, or juz by juz.", gesture: "tap" },
    { spot: "read.row", line: "Tap a surah to open it. Its two bars fill as you mark ayahs memorized and understood.", gesture: "tap" },
  ],
  reader: [
    { spot: "reader.ayah", line: "Tap an ayah for its transliteration, and again for each word's meaning.", gesture: "tap" },
    { spot: "reader.ayah", line: "Press and hold an ayah for every word with its meaning, and to hear it.", gesture: "hold" },
    { spot: "reader.nav", line: "Go to any surah or juz.", gesture: "tap" },
    { spot: "reader.view", line: "Set the script, its size and the page color.", gesture: "tap" },
    { spot: "reader.quick", line: "Tap Translation for word by word transliteration, then meanings. The page button opens the flowing page, then the mushaf." },
  ],
  progress: [
    { spot: "progress.mark", line: "Tap Mark to add the surahs you already know.", gesture: "tap" },
    { spot: "progress.pager", line: "Swipe across for the Wall of every ayah, each juz, your stats and your week.", gesture: "swipe" },
    { spot: "progress.views", line: "Or tap a name to go straight to that view.", gesture: "tap" },
  ],
  learn: [
    { spot: "learn.ring", line: "How much of the Quran is made of words you know." },
    { spot: "learn.begin", line: "The most common words, a few a day, starting with Al-Fatiha. Each comes back just before you would forget it.", gesture: "tap" },
    { spot: "learn.course", line: "Grammar and full sentences, when you want to go deeper.", gesture: "tap" },
  ],
  barakah: [
    { spot: "barakah.ring", line: "How much of today's practice is done." },
    { spot: "barakah.week", line: "Your last seven days. Tap to look back at your prayers and practices.", gesture: "tap" },
    { spot: "barakah.tile", line: "Tap a practice to tick it.", gesture: "tap" },
    { spot: "barakah.tile", line: "Press and hold one for what it is and why.", gesture: "hold" },
    { spot: "barakah.prayer", line: "Prayers: tap once for prayed late, twice for on time.", gesture: "twice" },
  ],
};
