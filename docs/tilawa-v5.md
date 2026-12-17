# Tilawa v5 in Durus (17 Dec 2026)

SDK 2.5.0 adds a 2.2 MB word verifier ("v5") beside the v3 model. On React Native the SDK only uses it if the file is already on the phone, and says nothing if not: src/recite/model.ts fetches it, src/recite/engine.ts tells the SDK where it is.

Only its vowel check is on (`classes: ["short_vowel"]`), in the reader, the mushaf and Recite; not in the memorization test. A vowel note is a hint: it never costs an ayah its mark.

## How it was tested

On a computer, with the lite model phones run, on ayahs by six reciters from Quran Foundation.
- Wrong vowel: a word swapped for the same word by the same reciter with another ending, such as Allaha for Allahu. 252 in three rounds.
- Control: the same swap with the right ending.
- Clean: ayahs as recorded.

| | wrong vowels caught |
|---|---|
| 2.4 (before) | 4 of 84 |
| 2.5 without v5 | 10 of 84 |
| 2.5 with v5, round 1 (every check on) | 35 of 84 |
| vowels only, round 2 | 25 of 84 |
| vowels only, round 3 | 18 of 84 |

Vowel notes on correct recitation in rounds 2 and 3: 8 in 5,477 words; in round 1, none.

With every check on, round 1 also flagged 15 other things in 593 clean words by master reciters: heavy letters 8, ghunna 4, qalqalah 2, shadda 1. Those stay off. The letter pairs (sad and sin, and so on) caught nothing more here and added a few false notes: off too.

Not tested: a learner's voice, a phone's microphone, speed on a phone, vowels inside a word.

2.5 itself now marks some wrong endings as a wrong word (8 of 84 in round 1, none with 2.4). Those are red, and count as a slip like any other.

To see whether it is running on a phone: Settings, Recitation test, Check a passage. The log says "vowels (Tilawa v5): on".

## Wrong letters (17 Dec, later)

Tilawa asks v5 only about a fixed list of pairs, and و for ف is not on it, though the model hears the difference. `src/recite/letters.ts` asks one more question of the same scores: how much likelier is the word with one other consonant, over every way of timing it, than the word as written. No retraining and no new download.

- و and ف opening a word: always tried. Limit 5.
- Every other consonant: only if the result is itself a word of the Quran. Limit 9. Without that rule it heard 199 mistakes in 11,628 letters of good recitation. So a slip that makes no Quran word is not caught by this check.
- The limits were set on surahs 2, 18, 36, 37, 56, 59, 67, 78 and then left alone.

Checked on sixteen other surahs, six reciters, with `scripts/recite-bench/bench.mts` running the app's own code (seeds 902 and 903):

| | before | now |
|---|---|---|
| و and ف swapped | 3 of 144 | 98 of 144 |
| another letter swapped, making a real word | 3 of 48 | 55 of 144 |
| same word from another ayah put in (should be silent) | | 2 of 288 |
| letter notes on whole ayahs as recorded | | 0 in 4,287 words |
| letter notes on the untouched words of the edited ayahs | | 5 in 8,798 words |

"Before" is the live app on the earlier sets of the same kind, not on the same clips. All of it is studio recitation with words cut and pasted: a learner's voice and a phone's microphone are still not tested. The extra work is about 2 ms a word with the fast engine off.

A letter is a gold hint like a vowel. It never costs an ayah its mark and is not in the memorization test. Settings, Recitation test says "letters: on".

## "al-hamda" for "al-hamdu" (17 Dec)

A post on X says v5 alerts you to this slip. Checked on surahs 1, 6, 7, 10, 14, 16, 17, 18, 27, 29, 30, 31, 34, 35, 39, 40, 45 and 64, six reciters. "Al-hamda" is nowhere in the Quran, so the closing "du" was cut off at the d and the same reciter's "da" or "di" from another word put in; the control is another "du".

| | marked |
|---|---|
| al-hamda | 20 of 54 (in 1:2, 6 of 24) |
| al-hamdi | 17 of 54 (in 1:2, 5 of 24) |
| al-hamdu, put in the same way | 0 of 54 |
| as recorded | 0 of 36 |

The app and Tilawa as released gave the same figures. So it does hear it, roughly one time in three, and stayed quiet when the word was right. Pasted studio sound, not a learner on a phone.
