# The English lit along with the recitation

Which English words answer which Arabic word, for the six translations. Only numbers ship (assets/quran/follow-*.json), never the text.

1. `scripts/follow/fetch.mjs 20 85 19 22 203 84` (needs the app key in server/.env.local) saves every surah's words and translation to a `tr` folder beside it. Keep that folder out of git: it is Quran Foundation's text.
2. `scripts/follow/align2.py 3:3 2:255` learns, over all six translations at once, how likely each English word is for each Arabic word and for each word of its Quran Foundation meaning (an IBM Model 1 with a position prior, five rounds, about six minutes), saves it to `t.pkl`, and prints those ayahs to read over.
3. `scripts/follow/gen.py` finds the best path through each ayah (a hidden Markov model that prefers staying on a word or moving to the next) and writes the files.

Run from a scratch copy of the folder. Run it again when a translation is added, or when Quran Foundation changes enough wording that ayahs stop lighting: an ayah whose word count changed is left unlit (src/quran/follow.ts).
