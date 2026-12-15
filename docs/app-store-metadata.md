# App Store Connect metadata

Written to be pasted into App Store Connect as is. Every field is inside
Apple's limit. Rewritten 14 Dec 2026 for the five tabs (Search, Read,
Progress, Learn, Barakah), guest mode, prayer times and the widgets.

Anything marked **YOU** needs the owner.

---

## Name (30)

```
Durus: Quran and Arabic
```

## Subtitle (30)

```
Read, memorize, understand
```

## Promotional text (170, editable without a build)

```
Ask the Quran in your own words, read with every word explained, watch your hifz grow and keep a calm daily practice, with prayer times on your Lock Screen.
```

(158 characters.)

## Description (4000)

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
transliteration, one tap apart. Recite along and Durus follows you on your
phone, or hide the page and test your memory with Reveal. Pick your Arabic
typeface and size, and pick up where you left off.

PROGRESS
Every ayah of the Quran as a single dot. Recite what you have memorized once
from memory and watch the map fill in, surah by surah and juz by juz. A quiet record of everything
you carry with you.

LEARN
Learn the Arabic of the Quran one word at a time. Each word comes back just
before you would forget it, and the question gets harder as the word gets
easier: choose the meaning, then type it, then produce the Arabic yourself.

BARAKAH
Small daily practices, done consistently: the five prayers, the morning and
evening adhkar, your daily portion of Quran. Prayer times for where you are,
worked out on your phone, with the method that fits your country.

WIDGETS AND LIVE ACTIVITY
The next prayer and a live countdown on your Home Screen and Lock Screen,
drawn on the sky of the hour, from dawn gold at Fajr to deep indigo at Isha.
Turn on the Live Activity to keep the next prayer in the Dynamic Island.

THREE LOOKS
Light, Dark, and Flower, a soft garden that drifts behind your pages.

QUIET BY DESIGN
No streaks to protect, no badges, no noise. Only the reminders you turn on.

NO ACCOUNT NEEDED
Everything works without signing in. Make an account if you want your Arabic
lessons kept safe across phones. Export your lesson history any time, and
delete your account from inside the app.

CREDITS
Quran text from Tanzil. Translations, word meanings and recitation from
Quran.com, provided by Quran Foundation. Full credits in Settings, About Durus.
```

## Keywords (100)

```
quran,hifz,memorize,arabic,prayer times,adhkar,tafsir,surah,ayah,translation,muslim,islam,widget
```

(97 characters.)

## URLs

| Field | Value |
|---|---|
| Support URL | `https://durus.space/support` |
| Marketing URL | `https://durus.space` |
| Privacy Policy URL | `https://durus.space/privacy` |

**YOU**: the support and privacy pages show `hello@durus.space`. That inbox has
to exist and be read; App Review writes there.

## Category

- Primary: **Reference**
- Secondary: **Education**

## Age rating

No to every content category (no violence, sexual content, gambling, drugs,
horror, profanity, user-generated content or open web browsing).

New question on AI: Durus has an AI-assisted search. Answer that it does, and
that its output is limited to pointing at places in the Quran with a short
reason; it does not chat, generate images or give advice. Expected rating: 4+.

## Export compliance

Already in the binary (`ITSAppUsesNonExemptEncryption: false`, HTTPS only).

---

## App Privacy questionnaire

Must agree with durus.space/privacy.

| Data type | Collected | Linked to the person | Purpose | Tracking |
|---|---|---|---|---|
| Email address | Yes, only with an account | Yes | App functionality | No |
| Name | Yes, only with an account | Yes | App functionality | No |
| Other user content (Arabic lesson and review history, course settings) | Yes, only with an account | Yes | App functionality | No |
| Search history (search text) | Yes | **No** | App functionality, Analytics (search timing until 15 Jan 2027) | No |
| Device ID (made by the app, to tell your phones apart in sync) | Yes, only with an account | Yes | App functionality | No |
| Audio (microphone) | **No**: recitation is heard on the phone and never uploaded | | | |
| Precise or coarse location | **No**: prayer times are worked out on the phone; Durus never receives it (only Apple's own geocoder sees it, to name the city) | | | |
| Diagnostics: Crash Data and Other Diagnostic Data (error reports: what broke, app and iOS version) | Yes | **No** | App functionality | No |
| Performance Data (how long each search took, until 15 Jan 2027) | Yes | **No** | Analytics | No |
| Product interaction, other usage data, advertising data | **No** | | | |

Tracking across other companies' apps or sites: **No**.

Search text is sent to an AI service (Google Gemini, with Groq as a fallback)
to find matching places, without any account or device identifier, and common
questions are answered from a stored list. Voice search uses Apple's speech
recognition.

---

## App Review notes

```
Durus works fully without an account: on the welcome screen tap "Continue
without an account". An account is only needed to keep progress in sync across
phones.

To test sign in, use this account (email and password):
  Email:    review@durus.space
  Password: <see the App Review Information sign-in fields>
On the sign-in screen choose "Sign in with email", enter the address, then the
password. Sign in with Apple and Google also work.

Things worth seeing:
- Search tab: type or say a feeling, e.g. "I feel anxious". The AI only points
  to places in the Quran; the Quran text and translation come from a verified
  source and are never generated. It never gives religious rulings.
- Read tab: open any surah, try the bar at the bottom (translation, word by
  word, recite along).
- Barakah tab: "Show prayer times" asks for location once; times are worked
  out on the phone and the location is never sent to our servers.
- Widgets: Home Screen and Lock Screen widget "Prayer times" and "Prayer sky";
  the Live Activity is in Settings, Prayer times.

- Progress tab: marking ayahs memorized asks for them recited once from
  memory (a short test, heard on the phone).

Microphone: used for recite along and the memorization test (heard on the
phone, never uploaded) and for voice search (Apple speech recognition).

Account deletion: Settings, Account, Delete account.

Notifications are local reminders at times the user picks; there is no push.
```

**YOU**: put the review account's email and password in App Review
Information, Sign-in required, rather than in the notes.

### The review account

In Clerk, Durus, **Production**: Users, Create user, `review@durus.space`, set
a password (Clerk, User and authentication: Password must be on). Then sign in
as it once on a phone and mark a few surahs memorized (by passing the test), so the reviewer lands on real content. Marks are kept
on the phone, not the account, so this only helps on that phone.

---

## Screenshots

**YOU**: 6.9 inch iPhone, 1320 x 2868, at least three, up to ten. Suggested,
in Light or Flower:

1. Search with results for "I feel anxious"
2. Read, a surah with word by word
3. Progress, the map partly filled
4. Barakah with prayer times
5. A Home Screen with the Prayer times widget (medium) and a Lock Screen with
   the rectangular one
6. Learn, a question card

---

## What's New (first release)

```
First release.
```
