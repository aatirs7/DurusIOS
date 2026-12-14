# Durus: what it is, for a design review

Written 13 December 2026, for sharing with another AI or a designer alongside screenshots of every screen. It describes the app as it stands, its users, and the design rules it follows, so feedback starts from the same place.

## The app in one line

Durus is an iPhone app for reading, understanding and memorizing the Quran, with an AI search that finds ayahs for a feeling or a topic, and an Arabic course built on the Quran's own most common words.

## Who it is for

- Muslims who read the Quran in Arabic but understand little of it, and want to.
- People memorizing (hifz), from a few short surahs to much more, who want to revise and see what they carry.
- English speakers first. The Arabic is always the Quran's own text; English is for meaning and teaching.

## The five tabs

1. **Search** (home). Opens to a centred search bar under the word دُرُوس and "What would you like to read?". Type a surah, an ayah reference, a topic or how you feel ("when I lost someone"), and Durus finds the ayahs. Up to three suggestions appear under the bar as you type, "Did you mean ...?" catches misspellings, and "Show more" at the end of the list finds more places. The AI explains why each came up but never gives religious rulings; for those it says to ask a scholar. Also: a mic to search by voice, a waveform icon to recite an ayah and find it, a chip for the day ("It's Friday: read Al Kahf"), and Continue reading.
2. **Read.** The 114 surahs. The reader has a page view (continuous Arabic like a mushaf) and an ayah-by-ayah view with translation, transliteration, or word-by-word meaning under each word. Tap an ayah for its tools (memorized, understood, bookmark, recite, share); press and hold for a zoomed word-by-word card with audio. A small glass bar at the bottom holds the quick options: Recite along (the page follows your voice word by word, marking slips), Reveal (the page stays hidden as a faint ghost and each word appears as you say it), one button that steps through Translation, Word by word and Transliteration, and page view. The bar folds into its first bubble with one glass motion. Font, colours and spacing live under Aa.
3. **Progress.** What you have memorized and understood: a ring, a wall of all 6,236 ayahs, each juz, and your week. From here: Test yourself (a quiz on ayahs you marked memorized and understood) and Revise by reciting (spaced revision).
4. **Learn.** The Arabic course: the Quran's most common words, taught in short drills and brought back just before you would forget them (spaced repetition), plus the fuller Arabic Course (books and lessons) under "Go deeper".
5. **Barakah.** Daily practice: Fajr, morning and evening adhkar, your daily portion of Quran, and the five prayers.

Also: Settings, an onboarding flow (welcome pages, your name, what you have memorized, reminders, sign in), and sign in with Apple, Google or email (optional; without an account everything stays on the phone).

## Recitation (on the phone, nothing uploaded)

An on-device speech model (Tilawa) listens as you recite. It follows you word by word, flags a wrong, missed or added word, and with "Check my tajweed" on also notes pronunciation (letters, madd, shadda, ghunna, qalqalah). Marks are hints, never verdicts; the learner decides.

## Design language

- **Calm and bookish, not gamified.** Paper backgrounds, ink-blue type, generous space. No streak flames, confetti or mascots.
- **Colour.** Light: paper #F6F4EF, ink #1E356F, lapis #2A4A8B (the one primary action per screen), saffron #9C6F1E (memorized), verdigris #34705F (understood), clay #9C454D (to check). Dark: paper #131722, ink #E9E7E1, lapis #7FA0DC. Light and dark are both first class.
- **Type.** Satoshi for the interface; Amiri Quran for the Quran text; Amiri for other Arabic.
- **Liquid Glass (iOS 26)** for controls that float over content (tab bar, search bar, pills, toolbars), with a solid fallback below iOS 26 or with Reduce Transparency. Content (Quran text, cards) is never inside glass, and there is no glass on glass.
- **Motion.** Few, slow, eased animations; everything honours Reduce Motion.
- **Writing.** Short plain sentences, no em dashes, no hype.

## What I would like opinions on

- First impression and the home screen: is it clear what to do?
- The reader: page view and the ayah tools; is reciting along discoverable?
- Progress: does it make memorization feel rewarding without being a game?
- Visual polish: spacing, hierarchy, colour, the glass controls, dark mode.
- The onboarding welcome pages (being tested: "Garden", flowers seen through a frosted glass grid, moving from morning to night).
- The reader's quick options bar: are the right things on it, and is it clear?
- Anything that looks unfinished, inconsistent or confusing.
