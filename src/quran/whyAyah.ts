/* The well loved ayahs Search takes in turn, one a day. */
export const DAILY: [number, number][] = [
  [94, 5], [13, 28], [2, 286], [2, 152], [65, 3], [39, 53], [2, 186], [3, 139], [20, 25], [93, 5],
  [50, 16], [2, 153], [29, 69], [3, 173], [8, 46], [17, 82], [21, 87], [14, 7], [65, 2], [11, 115],
  [40, 60], [57, 4], [3, 159], [16, 97], [2, 201], [25, 74], [9, 40], [12, 87], [55, 13], [3, 8],
];

/*
  Why each of the daily ayahs on Search matters (owner, 28 Dec). Written to the
  reader, in plain words: what it gives you, or when to reach for it. Not where
  it sits in the surah: the first lines did that, and the owner "didn't get it".

  In Durus's own words, and nothing beyond what the ayah or the ones around it
  say: no rulings, no virtues or rewards added. An ayah without a line here (one
  the giver chose, say) shows its translation alone; nothing is made up for it.
*/
const WHY: Record<string, string> = {
  "2:152": "You are never forgotten. The moment you remember Allah, He remembers you.",
  "2:153": "When life gets heavy, you have two things to reach for: patience and prayer. And you are not alone in it, because Allah is with the patient.",
  "2:186": "You don't need anyone in between. Allah is near, He hears you, and He answers when you ask.",
  "2:201": "You can ask for a good life here and a good life after. This one short dua asks for both.",
  "2:286": "Whatever you are carrying, Allah knows you can carry it. And when it feels like too much, the rest of this ayah gives you the words to ask for help.",
  "3:8": "Faith can go up and down. This is a dua to say when you want your heart to stay close to Allah.",
  "3:139": "Losing or failing at something is not the end. When you feel low, this tells you to lift your head up again.",
  "3:159": "Being gentle is what keeps people close to you. So forgive people, ask what they think, and once you decide, trust Allah.",
  "3:173": "When something scares you, you can say what they said: Allah is enough for us, and He is the best to rely on.",
  "8:46": "Arguing with your own people makes all of you weaker. Next time a fight is starting, patience is the stronger choice.",
  "9:40": "Even with danger right outside, the Prophet ﷺ told his friend not to be sad, because Allah was with them. You can tell yourself the same.",
  "11:115": "Nobody may notice the good you do, but Allah does. None of it is wasted, so keep going.",
  "12:87": "Yaqub had been without his son for years and still would not give up. However long you have been waiting, don't lose hope in Allah.",
  "13:28": "When your mind won't settle, this tells you what calms a heart: remembering Allah.",
  "14:7": "Want more of the good in your life? Start by being thankful for what is already there.",
  "16:97": "A good life is not only for some people. Any man or woman who believes and does good is promised one.",
  "17:82": "The Quran is not only for learning. When you are hurting, you can come to it to heal.",
  "19:96": "You don't have to chase being loved. Believe and do good, and Allah Himself promises to give you love.",
  "20:25": "Say this before something hard, like a talk, an exam or a big day. Musa said it before he went to face Pharaoh.",
  "21:87": "Even when you got yourself into it, you can still call on Allah. Yunus did, from the darkness, and Allah saved him.",
  "25:74": "You can ask Allah for your family. This dua asks for a home that makes you happy, and for a life that is a good example to others.",
  "29:69": "You don't need to have it all figured out. Keep trying for Allah's sake, and He will show you the way.",
  "39:53": "No matter what you have done, it is not too late. Allah forgives all sins, so don't give up on His mercy.",
  "40:60": "Whatever you need, ask. Allah tells you to call on Him, and promises to answer.",
  "50:16": "You never have to explain yourself to Allah. He already knows what is on your mind, and He is closer to you than your own veins.",
  "55:13": "It asks you to stop and look at what you have. Pick one blessing today and be thankful for it.",
  "57:4": "Wherever you go today, you are not alone. Allah is with you, and He sees what you do.",
  "65:2": "When you feel stuck, stay mindful of Allah. He promises a way out, even when you can't see one yet.",
  "65:3": "If you are worried about money or what comes next, help can come from where you never expected. Rely on Allah, and He is enough for you.",
  "93:5": "If today is hard, better is coming. Allah told the Prophet ﷺ this when he was going through a hard time.",
  "94:5": "Whatever is hard right now, ease comes along with it. The next ayah says it again, so you can be sure.",
};

export const whyAyah = (surah: number, ayah: number): string | null => WHY[`${surah}:${ayah}`] ?? null;
