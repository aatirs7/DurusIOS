/* The well loved ayahs Search takes in turn, one a day. */
export const DAILY: [number, number][] = [
  [94, 5], [13, 28], [2, 286], [2, 152], [65, 3], [39, 53], [2, 186], [3, 139], [20, 25], [93, 5],
  [50, 16], [2, 153], [29, 69], [3, 173], [8, 46], [17, 82], [21, 87], [14, 7], [65, 2], [11, 115],
  [40, 60], [57, 4], [3, 159], [16, 97], [2, 201], [25, 74], [9, 40], [12, 87], [55, 13], [3, 8],
];

/*
  Why each of the daily ayahs on Search matters (owner, 28 Dec: the second
  slide has "the translation, and some like why it's important").

  In Durus's own words, and only what the ayah itself or the ayahs around it
  say: no rulings, no virtues or rewards beyond the text, nothing about when it
  came down except Uhud and the cave, which the passages themselves speak of.
  An ayah without a line here (one the giver chose, say) shows its translation
  alone; nothing is ever written for it.
*/
const WHY: Record<string, string> = {
  "2:152": "A promise in both directions, in a handful of words. Remember Allah, and Allah remembers you.",
  "2:153": "It names two things to hold on to when life is heavy, patience and prayer, and says who is with those who are patient.",
  "2:186": "It comes in the middle of the ayahs about fasting in Ramadan. Allah says He is near, and that He answers the one who calls on Him.",
  "2:201": "A whole dua in one line. It asks for good in this life and good in the next, so you never have to choose between asking for one or the other.",
  "2:286": "The last ayah of the longest surah. It says no soul is given more than it can carry, then teaches you a dua to say back.",
  "3:8": "A dua for people who already have faith, asking Allah to keep the heart steady after He has guided it.",
  "3:139": "It sits among the ayahs about Uhud, a day of loss. To people who were hurting, it says do not weaken and do not grieve.",
  "3:159": "It shows how the Prophet ﷺ led people: gently, with forgiveness, by asking their opinion, and then by trusting Allah.",
  "3:173": "People were told to be afraid, and it only made their faith stronger. The words they answered with are ones you can say too.",
  "8:46": "It warns that arguing with each other drains a people's strength, and asks for patience instead.",
  "9:40": "Two people hiding in a cave, with others searching for them. The words said there were: do not grieve, Allah is with us.",
  "11:115": "For the good you do that nobody seems to notice. It says Allah does not let it go to waste.",
  "12:87": "Yaqub says this to his sons after years without Yusuf. He had every reason to give up, and he tells them not to lose hope in Allah's mercy.",
  "13:28": "For a heart that will not settle. It says where rest is found: in the remembrance of Allah.",
  "14:7": "Gratitude is tied to a promise here. Be thankful, and Allah says He will give you more.",
  "16:97": "The promise is for anyone, man or woman, who believes and does good: a good life, and a reward for the best of what they did.",
  "17:82": "It says what the Quran is for the people who believe in it: a healing and a mercy.",
  "19:96": "Those who believe and do good are promised love, and it is the Most Merciful who gives it.",
  "20:25": "What Musa asked for first, just after being sent to Pharaoh. Before anything else, he asked Allah to open his heart.",
  "21:87": "The dua of Yunus from inside the darkness. The very next ayah says Allah answered him, and that He saves the believers in the same way.",
  "25:74": "Among the qualities of the servants of the Most Merciful is this dua, for a family that brings joy to the eyes.",
  "29:69": "The last ayah of its surah, and a promise about effort. Strive for Allah, and He will guide you to His ways.",
  "39:53": "It speaks to people who have wronged themselves, and calls them My servants. It tells them never to give up on Allah's mercy.",
  "40:60": "It is an invitation in your Lord's own words: call on Me, and I will answer you.",
  "50:16": "Allah knows even what you whisper to yourself, and is closer to you than your own jugular vein.",
  "55:13": "This question comes back 31 times in the surah. Each time, it follows something worth stopping to notice.",
  "57:4": "From the making of the heavens and the earth, it turns to you: He is with you wherever you are.",
  "65:2": "It comes in the middle of the ayahs about divorce, one of the hardest times in a life, and there it promises a way out.",
  "65:3": "It says provision can come from where you never expected, and that Allah is enough for whoever relies on Him.",
  "93:5": "Spoken to the Prophet ﷺ, just after he is told his Lord has not left him. What is coming will be enough to make him content.",
  "94:5": "The ease is with the hardship, not only after it. It is so sure that the next ayah says it again.",
};

export const whyAyah = (surah: number, ayah: number): string | null => WHY[`${surah}:${ayah}`] ?? null;
