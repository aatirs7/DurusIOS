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
