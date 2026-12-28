# Google Play listing and forms

Updated 28 Dec 2026 for the first Android version. It has everything the iPhone
has except the widgets, the lock screen countdown and the private gift. The iPhone listing is docs/app-store-metadata.md.
Check every line against the build that is really uploaded. **YOU** = the owner.

## Listing

App name (30): `Durus: Quran and Arabic`

Short description (80):

```
Search the Quran in your own words, read, track your hifz and learn Arabic.
```

Full description (4000):

```
Durus is a calm place to read, memorize and understand the Quran.

SEARCH IN YOUR OWN WORDS
Say what is on your mind, "I feel anxious", "patience", "the story of Yusuf",
and Durus points you to the places in the Quran that speak to it, each with a
one line reason. Type or speak. Find any surah or ayah directly, like 2:255 or
"kahf 10". The Quran text and translation always come from the verified
source, never from the AI, and Durus never gives religious rulings.

READ
The Quran in the Uthmani script with translation, word by word meanings and
transliteration, one tap apart. Pick your Arabic typeface and size, and pick up
where you left off.

RECITE
Recite an ayah and Durus finds where it is. Follow along as you read, or test
what you have memorized. It listens on your phone; no recording leaves it.

PROGRESS
Every ayah of the Quran as a single dot. Mark what you have memorized and
understood, and watch the map fill in, surah by surah and juz by juz.

LEARN
Learn Arabic one word at a time. Each word comes back just before you would
forget it, and the question gets harder as the word gets easier. Know some
already? Test out of a stage and go straight past it.

BARAKAH
Small daily practices, done consistently: the five prayers, the morning and
evening adhkar, your daily portion of Quran. Prayer times for where you are,
worked out on your phone, with the method that fits your country.

THREE LOOKS
Light, Dark, and Flower, a soft garden that drifts behind your pages.

QUIET BY DESIGN
No ads, no paywalls, no noise. Only the reminders you turn on.

NO ACCOUNT NEEDED
Make an account if you want your progress kept safe across phones. Export your
data any time, and delete your account from inside the app.

CREDITS
Quran text from Tanzil. Translations, word meanings and recitation from
Quran.com, provided by Quran Foundation. Full credits in Settings.
```

- Category: Books and Reference. Tags: chosen in Play Console.
- Website `https://durus.space`, privacy `https://durus.space/privacy`, email `hello@durus.space` (only once its forwarding works; see Before release).
- Pictures: `assets/store/play-icon-512.png`, `assets/store/play-banner-1024x500.png` (npx tsx scripts/make-play-art.ts). Screenshots, in order: `assets/store/play-shot-1-search.png` to `play-shot-6-barakah.png` (1080 by 1920, from the real Android app).

## Data safety form

Encrypted in transit: yes. People can ask for deletion: yes. Nothing is sold.

| Play's type | Collected | Shared | Optional | Why |
|---|---|---|---|---|
| Name, email address, user IDs | Yes, only with an account | No (Clerk and Neon work for us) | Yes | Account, app functionality |
| Other user generated content (marks, lesson and review history) | Yes | No | Yes, backup can be turned off | App functionality |
| In-app search history (the text searched) | Yes, not tied to a person | Check: Google's free AI service may use the text itself | Yes | App functionality |
| App interactions (daily totals per screen) | Yes, no identifier | No | Yes, can be turned off | Analytics |
| Crash logs and diagnostics | Yes, no identifier | No | No | App functionality |
| Performance (search timing, ends 15 Jan 2027) | Yes, no identifier | No | No | Analytics |
| Device or other IDs (the backup's random key, one per phone for sync) | Yes | No | Yes | App functionality |
| Approximate location | No: used on the phone only | No | Yes | |
| Audio | No: reciting is checked on the phone, and voice search is heard by the phone's own speech service | No | Yes | |

**YOU**: read the search row. It is the one answer that is a judgment call.

## Other forms

- Content rating: a reference app with no violence, sexual content, gambling or
  chat between people.
- Audience: 13 and over, which matches the privacy page.
- Ads: none. News, health, finance and government app: no.
- AI: search points to places in the Quran; the AI writes only the one line reason.
- App access: everything works without an account. No sign in needed for review.
- Account deletion address: `https://durus.space/delete-account` (live).

## Before release

Done: Expo keeps the upload key; the review ask opens the Play page; the
privacy page covers Android and `https://durus.space/delete-account` is live;
the store file is built (1.0.1, version code 2, Expo build e40bd014).

hello@durus.space: the mail records point at ImprovMX, but no forwarding exists
yet (28 Dec: its server refuses the address). The owner makes the free account.

1. **YOU**: the Play developer account (company; D-U-N-S number applied for 28 Dec), its payment and identity check.
2. The first upload to Play is by hand in Play Console (the .aab from Expo).
3. **YOU**: agree to Google's terms and check the data safety answers above.
4. Sign in with Google and email, reciting, sound and reminders tried on a real
   Android phone from the internal test track.
5. Google sign in: add Play's own signing certificate to Clerk if it is asked for.
