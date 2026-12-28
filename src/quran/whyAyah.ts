/* The well loved ayahs Search takes in turn, one a day. */
export const DAILY: [number, number][] = [
  [94, 5], [13, 28], [2, 286], [2, 152], [65, 3], [39, 53], [2, 186], [3, 139], [20, 25], [93, 5],
  [50, 16], [2, 153], [29, 69], [3, 173], [8, 46], [17, 82], [21, 87], [14, 7], [65, 2], [11, 115],
  [40, 60], [57, 4], [3, 159], [16, 97], [2, 201], [25, 74], [9, 40], [12, 87], [55, 13], [3, 8],
];

/*
  What is behind each of the daily ayahs on Search (owner, 28 Dec: "do more
  research for those and make it make sense"): what was going on, then what it
  means for the reader.

  Written in Durus's own words from two tafsirs, read for all 31 on 28 Dec:
  Ibn Kathir (abridged) and Ma'arif al-Qur'an. `from` names the one it mostly
  rests on, and the card shows it. No rulings, and no hadith graded weak there.
  A person of knowledge should still read them. An ayah without an entry (one
  the giver chose, say) shows its translation alone; nothing is made up for it.
*/
const BEHIND: Record<string, Behind> = {
  "2:152": { text: "The ayah before this lists what Allah gave us: a Messenger, a Book, and things we never knew. This is how to say thank you: remember Him. And you never remember Him alone. When you do, He remembers you.", from: "Tafsir Ibn Kathir" },
  "2:153": { text: "Ibn Kathir says you are always in one of two places: enjoying something you should be thankful for, or going through something you need patience for. This ayah is for the second. It hands you the two best tools there are, patience and prayer.", from: "Tafsir Ibn Kathir" },
  "2:186": { text: "On a journey, the Companions were calling out to Allah at the top of their voices. The Prophet ﷺ told them to go easy on themselves: the One they were calling was closer to them than the necks of the animals they were riding. So you can whisper. He hears it.", from: "Tafsir Ibn Kathir" },
  "2:201": { text: "At Hajj, some people only ever asked Allah for rain and a good harvest, and never for anything after this life. Then this ayah shows people who ask for good in both. So ask for what you need here, and for Paradise too.", from: "Tafsir Ibn Kathir" },
  "2:286": { text: "People were worried they would be punished even for thoughts that cross their minds. This ayah settled it. A thought you did not choose, and did not act on, is not held against you. Allah only asks for what you are able to do.", from: "Ma'arif al-Qur'an" },
  "3:8": { text: "The Prophet ﷺ used to ask Allah to keep his heart firm, and then recite this ayah. If even he asked for that, it is normal for your faith to need looking after. This is the dua for it.", from: "Tafsir Ibn Kathir" },
  "3:139": { text: "The Muslims had just suffered a terrible loss at Uhud. Seventy of them were killed, and the Prophet ﷺ was hurt. This came to lift them back up: don't give up, and don't let sadness take over. One bad day was not the end of their story.", from: "Tafsir Ibn Kathir" },
  "3:159": { text: "At Uhud, some of the Companions made a mistake that cost everyone, and they were ashamed. Allah told the Prophet ﷺ to forgive them, to pray for them, and to keep asking for their opinion. That is how to treat someone who has let you down.", from: "Ma'arif al-Qur'an" },
  "3:173": { text: "The Muslims were still wounded from Uhud when they heard that an army was gathering against them again. The news only made their faith stronger. They said: Allah is enough for us, and He is the best to trust. Say it when the news is bad.", from: "Tafsir Ibn Kathir" },
  "8:46": { text: "This was said to an army, but it fits any family. When people trust each other, each one feels the strength of everyone. When they keep arguing, each one is left with only their own. So be patient with your people.", from: "Ma'arif al-Qur'an" },
  "9:40": { text: "The Prophet ﷺ and Abu Bakr were hiding in a cave from people who wanted to kill them. Abu Bakr said that if one of them looked down at his feet, he would see us. The Prophet ﷺ answered: what do you think of two, when Allah is the third with them?", from: "Tafsir Ibn Kathir" },
  "11:115": { text: "Just before this, we are told to pray through the day, and that good deeds wipe away bad ones. Keeping that up is the hard part. So this ayah says be patient and keep going, because Allah does not let any of it go to waste.", from: "Ma'arif al-Qur'an" },
  "12:87": { text: "It had been a very long time since Yaqub lost Yusuf. He still sent his sons out to look for him, and told them never to give up on Allah's mercy. And Yusuf was alive. If you have been waiting a long time for something, this one is for you.", from: "Ma'arif al-Qur'an" },
  "13:28": { text: "Ibn Kathir says hearts grow calm when Allah is remembered, and are content to have Him looking after them. So when your mind is racing, start small: a few ayahs, a quiet dua, or just saying His name.", from: "Tafsir Ibn Kathir" },
  "14:7": { text: "Musa was speaking to people Allah had saved from Pharaoh. He reminded them of it, and told them this promise: be thankful, and Allah gives you more. Being thankful is not only saying it. It is using what you have in a way that pleases Him.", from: "Ma'arif al-Qur'an" },
  "16:97": { text: "What is this good life? One answer, from Ali, is being content. It does not mean you will never be sick or short of money. It means you can go through those days with a heart at peace.", from: "Ma'arif al-Qur'an" },
  "17:82": { text: "Ibn Kathir says the Quran heals what gets into the heart: doubt, confusion, and being pulled toward what is wrong. So on a day when you feel off, opening the Quran is not one more thing to get done. It is the medicine.", from: "Tafsir Ibn Kathir" },
  "19:96": { text: "The Prophet ﷺ said that when Allah loves someone, He tells Jibril, Jibril tells everyone in the heavens, and then that person is loved on earth. So you don't have to win people over. Be good for Allah's sake, and leave their hearts to Him.", from: "Tafsir Ibn Kathir" },
  "20:25": { text: "Musa was being sent to the most powerful king on earth, in the very land he had once run away from. The first thing he asked for was not an army. It was a heart that could take it. Say this before something that scares you.", from: "Tafsir Ibn Kathir" },
  "21:87": { text: "Yunus was inside the fish, at the bottom of the sea, at night. Darkness on top of darkness. All he had left was this dua, where he praises Allah and admits he was wrong. Allah brought him out, and the next ayah says He saves the believers like that too.", from: "Tafsir Ibn Kathir" },
  "25:74": { text: "What makes you happiest when you look at your family? Ibn Abbas said this dua is about seeing them love and obey Allah. And being a leader here means being someone others learn good from. So it is a dua for them, and for who you are to them.", from: "Tafsir Ibn Kathir" },
  "29:69": { text: "One explanation Ibn Kathir shares: act on what you already know, and Allah will guide you to what you don't know yet. So you don't need to have it all worked out before you start. Take the step you can see.", from: "Tafsir Ibn Kathir" },
  "39:53": { text: "People who had killed, and done other terrible things, came to the Prophet ﷺ and asked if anything could make up for it. This was part of the answer. Turn back to Allah, and He forgives all of it, no matter how much there is.", from: "Tafsir Ibn Kathir" },
  "40:60": { text: "Ibn Kathir shares a line of poetry about this: people don't like to be asked, but Allah doesn't like it when you don't ask. So nothing is too small to bring to Him, and you are never bothering Him.", from: "Tafsir Ibn Kathir" },
  "50:16": { text: "Allah knows the things you have never said out loud. Many scholars say that this closeness is how completely He knows you, and Ibn Kathir says it is His angels. And the Prophet ﷺ said passing thoughts are forgiven, as long as you don't say them or act on them.", from: "Tafsir Ibn Kathir" },
  "55:13": { text: "The surah asks this 31 times, to humans and jinn together, as it goes through what Allah made and gave. Try answering it for real. Name one thing from today that you could never have given yourself.", from: "Ma'arif al-Qur'an" },
  "57:4": { text: "At sea or on land, at night or in the day, at home or in the middle of nowhere, Ibn Kathir says it is all the same: Allah sees you, hears you and knows what you keep inside. A comfort when you feel alone, and a reminder when nobody is looking.", from: "Tafsir Ibn Kathir" },
  "65:2": { text: "This promise comes in the middle of the ayahs about divorce, when everything can feel like it is falling apart. Ibn Mas'ud said no ayah in the Quran holds greater relief. Do what is right by Allah even then, and He makes a way out.", from: "Tafsir Ibn Kathir" },
  "65:3": { text: "The Prophet ﷺ said that if you truly relied on Allah, He would provide for you like He does for the birds. They leave hungry in the morning and come back full in the evening. But they do leave the nest. Do your part, and trust Him with the rest.", from: "Ma'arif al-Qur'an" },
  "93:5": { text: "The revelation had stopped for some days, and people mocked the Prophet ﷺ, saying his Lord had left him. This surah was the answer: He has not left you, and what is coming will make you content. A quiet stretch does not mean you are forgotten.", from: "Tafsir Ibn Kathir" },
  "94:5": { text: "In the Arabic of this ayah and the next, the hardship is the same one both times, but the ease is a new one each time. So one hardship comes with more than one ease. And it comes with the hardship, not only after it.", from: "Ma'arif al-Qur'an" },
};

export type Behind = { text: string; from: string };
export const behindAyah = (surah: number, ayah: number): Behind | null => BEHIND[`${surah}:${ayah}`] ?? null;
