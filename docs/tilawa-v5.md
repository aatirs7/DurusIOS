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

## Where v5 is weak, and the plan (17 Dec)

Engine 2.5.1 in a test rig (the app ships 2.5.0). Five studio reciters (AbdulBaset, as-Sudais, al-Afasy, al-Minshawi and ash-Shuraym), surahs 12, 19, 25, 40, 50, 55, 68, 76, 79 and 83, which were not used for tuning. Sound was cut and pasted to make each mistake, 60 of each. "App" is the checks the app has on; "all on" is every check v5 has.

| mistake | app | all on |
|---|---|---|
| word left out | 53 | 54 |
| fa for waw, waw for fa | 49 | 49 |
| another word said | 44 | 48 |
| word added | 43 | 43 |
| inner vowel, making a real word | 42 | 45 |
| wrong letter in the last word | 37 | 44 |
| inner vowel, making no word | 34 | 35 |
| a letter far from the right one, making a real word | 34 | 38 |
| ending vowel | 25 | 31 |
| a close letter (seen / saad), making a real word | 15 | 34 |
| wrong letter in the first word | 13 | 16 |
| wrong first letter, making no word | 6 | 11 |
| long vowel said short | 3 | 40 |
| natural madd cut short | 0 | 30 |
| close letter, making no word | 1 | 22 |
| short vowel said long | 0 | 7 |
| wrong letter inside, making no word | 0 | 5 |
| shadda added | 0 | 3 |
| shadda dropped | 0 | 2 |

Cost on 150 ayahs recited correctly (1,565 words): 5 false notes in the app, 54 with all on (27 heavy letters, 9 ghunna, 7 shadda, 5 qalqalah). In the 180 clips where the right sound was pasted in, the app marked the word in 2, all on in 6.

Not tested: learners, phone microphones. Pasted sound is also not how a person makes a mistake.

Plan, easiest first:

1. Turn on the length and close letter checks alone. They gave 1 false note in the 1,565 correct words, and would take long said short from 3 to 33, madd cut short from 0 to 30, close letters from 15 to 31, and close letters making no word from 1 to 22 (counted on these same clips). Check on other surahs and on 2.5.0 before shipping, and compare 2.5.0 with 2.5.1 on the same ayahs.
2. The first word: find out why 13 of 60, when the same slip later in an ayah is heard far more often.
3. Letters that make no real word: limits for each pair of letters instead of one for all, set on one group of surahs and checked on another.
4. Shadda and ending vowels: ask the listening model (v3) as well as v5, and mark only when both agree or one is very sure.
5. Real learners: record the owner and friends making chosen mistakes on a phone. The open learner sets (sobolev210/quran-recitation-errors, obadx/qdat) were used to train Tilawa's models, so they cannot test them fairly.
6. If it is still short after that: train their small model further, which needs a rented GPU.

## Hints for mistakes that were not there (17 Dec, evening)

A friend reciting Al-Mulk on a phone was told "fa, heard as mim" and "fa, heard as waw" on فِى in 67:16 and 67:17. The earlier checks used clean studio sound only, and did not show it.

The bench can now change the sound: ROOM (echo, noise, quieter) and FILTER (faster, duller, higher). Echo and noise alone made no false letter hints, only fewer catches. A higher voice gave the friend's mistake on the same word, 67:16. Fast and dull reading gave others. On surahs 2, 7, 19 and 67, four voices, 38,320 words, counting the edited clips: 160 false hints, 129 of them vowels.

The rule now: fa and waw 7 (was 5), other letters 12 (was 9), Tilawa's own vowel hints 10 (was no limit), a word of two sounds never, nor fa after a hidden noon. On those same clips that leaves about 26.

Checked on surahs 6, 20, 24, 33 and 48, in the same four voices, with the limits left alone:

| | |
|---|---|
| gold hints on whole ayahs recited correctly | 5 in 9,512 words |
| waw and fa swapped, heard | 73 of 192 |
| another letter making a real word, heard | 6 of 192 |
| a vowel swapped, marked | 31 of 192 |

So it misses much more than before: on the tuning surahs the old limits heard 144 of 240, 45 of 240 and 116 of 240. The letter check other than fa and waw now does very little. The step 1 checks in the plan above were measured on clean sound only, and need these voices before they ship.

## Every sound weighed (27 Dec)

Two things were wrong with the question asked of the scores.

1. The sound cut out for a word ends partway into the next word, but the whole next word was asked for. 42% of correctly recited words fitted badly for that reason alone. Now any end of the word before and any beginning of the word after will do, and before a pause the word's own last sound may be cut off. Under 1% fit badly.
2. One limit for all letters is too blunt. Now every one-sound change (letters, short vowels, a long vowel said short and the reverse) is weighed: the two sounds, how much likelier the change is, how clear the word was, how many of its other sounds are in doubt. The weights are in `src/recite/sure.ts`, fitted on planted mistakes and correct recitation, each reciter judged by a fit that had not heard them. The limit was set for 3 wrong hints in 10,000 words. Tilawa's own vowel hints are held back, so a word has one answer.

Final test, run once, after the rules were frozen: surahs 17, 21, 29, 39, 43 and 57, ten reciters (5, 10 and 11 never used before), plain and four changed voices, the app's whole engine, the same clips to both.

| planted mistake (640 of each) | before | now |
|---|---|---|
| waw and fa swapped | 75% | 81% |
| similar letters | 0% | 27% |
| other letters | 1% | 7% |
| a vowel inside a word | 37% | 48% |
| the vowel at a word's end | 12% | 31% |
| long vowel said short | 0% | 26% |
| short vowel said long | 0% | 12% |
| all | 18% | 33% |
| wrong hints on 104,732 correct words | 27 | 26 |

On the three reciters never used before it is lower: similar letters 14%, long said short 20%, other letters 0%, with 10 wrong hints in 31,989 words (12 before).

These are studio reciters with sounds swapped by a script, not learners. Recordings of real mistakes on a phone are still the only fair test. The held back surahs have now been used and cannot serve as a final test of these rules again.

The rig and the cloud runs are on the branch `recite-cloud` (`scripts/recite-bench/cloud` and `train`, GitHub's free ARM machines). Only scores are kept there, never recordings.

## The first and last word (28 Dec)

The engine cuts the first word of a session 0.1 to 0.3 s after it began, so the checker often never got its first letter, and cuts the last word short. On correct recitation the first word fitted badly 23% of the time and the last 29% (31 of each), against about 3% inside an ayah. `widened` in `src/recite/letters.ts` now takes 0.16 s more at an ayah's two ends (10% and 6%), up to the longest piece the checker will look at. The weights and the limit were not moved.

Same clips to both, eight reciters, plain and changed voices, surahs 13, 14, 26, 32, 33, 38, 41, 44, 52, 53, 69, 71, 74 and 80:

| planted mistake | before | now |
|---|---|---|
| waw and fa swapped as the very first letter | 5 of 112 | 48 of 112 |
| any, on the very first letter | 5 of 308 | 50 of 308 |
| elsewhere in the first word | 126 of 646 | 148 of 646 |
| in the last word | 133 of 570 | 152 of 570 |
| in the middle (not touched) | 289 of 770 | 289 of 770 |

Wrong hints on correct words: 12 before and 8 now in 42,738 (short ayahs of 32 other surahs, run after the cut was settled), 9 and 12 in about 37,700 in the test above. Letters other than waw and fa are still hardly heard as the very first sound (2 of 196).

### Real people

RetaSy Quranic Audio Dataset (Salameh et al. 2024, CC BY 4.0): people reciting on their own phones, each clip marked correct or incorrect by listeners, with no note of which word. The app marked something in 20 of 425 clips called incorrect and 1 of 355 called correct, the same before and after this change. The labels are rough (listeners agreed 0.63), and some of Tilawa's models may have been trained on this set, but it says plainly that planted mistakes flatter the checker. Any new version is to be tried on these clips too.

## Training the checker further (28 Dec): not used

Three versions (careful, even, bold: how hard each was pushed from the published one), 150 minutes each on eight reciters with planted mistakes. Judged on reciters 7 and 11, never trained on, with the weights fitted again for each. Share of planted mistakes caught, the range being two ways of keeping the fit apart from the test:

| | 3 wrong hints in 10,000 | 8 | 20 |
|---|---|---|---|
| published | 16 to 22% | 30 to 37% | 44 to 52% |
| careful | 9 to 14% | 15 to 30% | 47 to 54% |
| even | 1 to 10% | 6 to 23% | 30 to 51% |
| bold | 1 to 3% | 8 to 27% | 24 to 43% |

They hear more, but grow very sure of themselves on a few correct words, and those set the limit. At 3 in 10,000 that is only about 3 words of 9,713, so the figures are rough; the order is not. Asking the old and new together did not help at the strict end either.

On real people (780 RetaSy clips, 86 people), how well the raw scores tell clips called incorrect from clips called correct (0.5 is a coin toss, 1 is perfect): published 0.70, careful 0.66, even 0.66, bold 0.64. The first two gaps are within chance; bold is worse. None is better, so none ships. Reciters 5 and 10 were not used and are still unseen by any of this.

More practice on the same kind of recitation is not the way. What is missing is many more voices and real mistakes with the word known.
