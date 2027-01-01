/* App Store listing, pushed with: npx eas-cli metadata:push --profile production
   Source text: docs/app-store-metadata.md. The review password and phone come from
   store.review.local.json, which is gitignored: {"demoPassword": "...", "phone": "+1..."} */
const fs = require('fs');
const path = require('path');

const config = {
  "configVersion": 0,
  "apple": {
    "version": "1.0.1",
    "copyright": "2026 Aatir Siddiqui",
    "categories": [
      "REFERENCE",
      "EDUCATION"
    ],
    "info": {
      "en-US": {
        "title": "Durus: Quran and Arabic",
        "subtitle": "Read, memorize, understand",
        "releaseNotes": "HEAR THE TRANSLATION\nPlay any ayah and turn on Translation to hear the English after each one. Urdu is in Settings.\n\nLISTEN WITH YOUR PHONE LOCKED\nThe recitation keeps playing, and you can pause or change ayah from the Lock Screen or your AirPods.\n\nPRAYER ALERTS\nHear the adhan at each prayer time. Turn it on in Settings, under Prayer times.\n\nNEW WIDGETS\nAn ayah each day, a map of the surahs you know by heart, and the daily hadith on your Home Screen.\n\nAPPLE WATCH\nRead the Quran, count your dhikr and see the next prayer on your wrist.\n\nQIBLA\nFind the Qibla from the Barakah page.",
        "promoText": "Ask the Quran in your own words, read with every word explained, watch your hifz grow and keep a calm daily practice, with prayer times on your Lock Screen.",
        "description": "Durus is a calm place to read, memorize and understand the Quran.\n\nSEARCH IN YOUR OWN WORDS\nSay what is on your mind, \"I feel anxious\", \"patience\", \"the story of Yusuf\", and Durus points you to the places in the Quran that speak to it, each with a one line reason. Type or speak. Find any surah or ayah directly, like 2:255 or \"kahf 10\". The Quran text and translation always come from the verified source, never from the AI, and Durus never gives religious rulings.\n\nREAD\nThe Quran in the Uthmani script with translation, word by word meanings and transliteration, one tap apart. Recite along and Durus follows you on your phone, or hide the page and test your memory with Reveal. Pick your Arabic typeface and size, and pick up where you left off.\n\nPROGRESS\nEvery ayah of the Quran as a single dot. Mark what you have memorized and watch the map fill in, surah by surah and juz by juz. A quiet record of everything you carry with you.\n\nLEARN\nLearn the Arabic of the Quran one word at a time. Each word comes back just before you would forget it, and the question gets harder as the word gets easier: choose the meaning, then type it, then produce the Arabic yourself.\n\nBARAKAH\nSmall daily practices, done consistently: the five prayers, the morning and evening adhkar, your daily portion of Quran. Prayer times for where you are, worked out on your phone, with the method that fits your country.\n\nWIDGETS AND LIVE ACTIVITY\nThe next prayer and a live countdown on your Home Screen and Lock Screen, drawn on the sky of the hour, from dawn gold at Fajr to deep indigo at Isha. Turn on the Live Activity to keep the next prayer in the Dynamic Island.\n\nTHREE LOOKS\nLight, Dark, and Flower, a soft garden that drifts behind your pages.\n\nQUIET BY DESIGN\nNo streaks to protect, no badges, no noise. Only the reminders you turn on.\n\nNO ACCOUNT NEEDED\nEverything works without signing in. Make an account if you want your Arabic lessons kept safe across phones. Export your lesson history any time, and delete your account from inside the app.\n\nCREDITS\nQuran text from Tanzil. Translations, word meanings and recitation from Quran.com, provided by Quran Foundation. Full credits in Settings, About Durus.",
        "keywords": [
          "quran",
          "hifz",
          "memorize",
          "arabic",
          "prayer times",
          "adhkar",
          "tafsir",
          "surah",
          "ayah",
          "translation",
          "muslim",
          "islam",
          "widget"
        ],
        "marketingUrl": "https://durus.space",
        "supportUrl": "https://durus.space/support",
        "privacyPolicyUrl": "https://durus.space/privacy"
      }
    },
    "advisory": {
      "alcoholTobaccoOrDrugUseOrReferences": "NONE",
      "contests": "NONE",
      "gamblingSimulated": "NONE",
      "medicalOrTreatmentInformation": "NONE",
      "profanityOrCrudeHumor": "NONE",
      "sexualContentGraphicAndNudity": "NONE",
      "sexualContentOrNudity": "NONE",
      "horrorOrFearThemes": "NONE",
      "matureOrSuggestiveThemes": "NONE",
      "violenceCartoonOrFantasy": "NONE",
      "violenceRealisticProlongedGraphicOrSadistic": "NONE",
      "violenceRealistic": "NONE",
      "gunsOrOtherWeapons": "NONE",
      "unrestrictedWebAccess": false,
      "gambling": false,
      "seventeenPlus": false,
      "lootBox": false,
      "advertising": false,
      "ageAssurance": false,
      "healthOrWellnessTopics": false,
      "messagingAndChat": false,
      "parentalControls": false,
      "userGeneratedContent": false,
      "kidsAgeBand": null,
      "ageRatingOverride": "NONE",
      "koreaAgeRatingOverride": "NONE"
    },
    "release": {
      "automaticRelease": true
    },
    "review": {
      "firstName": "Aatir",
      "lastName": "Siddiqui",
      "email": "aatirsiddiqui11@gmail.com",
      "demoUsername": "review@durus.space",
      "demoRequired": true,
      "notes": "Durus works fully without an account: on the welcome screen tap \"Continue without an account\". An account is only needed to keep progress in sync across phones.\n\nTo test sign in, use this account (email and password):\n  Email:    review@durus.space\n  Password: in the App Review sign-in fields\nOn the sign-in screen choose \"Sign in with email\", enter the address, then the password. Sign in with Apple and Google also work.\n\nThings worth seeing:\n- Search tab: type or say a feeling, e.g. \"I feel anxious\". The AI only points to places in the Quran; the Quran text and translation come from a verified source and are never generated. It never gives religious rulings.\n- Read tab: open any surah, try the bar at the bottom (translation, word by word, recite along).\n- Barakah tab: \"Show prayer times\" asks for location once; times are worked out on the phone and the location is never sent to our servers.\n- Widgets: Home Screen and Lock Screen widget \"Prayer times\" and \"Prayer sky\"; the Live Activity is in Settings, Prayer times.\n\nMicrophone: used for recite along (heard on the phone, never uploaded) and for voice search (Apple speech recognition).\n\nAccount deletion: Settings, Account, Delete account.\n\nNotifications are local: reminders at times the user picks, and alerts at the prayer times if the user turns them on (Settings, Prayer times). Those are marked Time Sensitive because a prayer has a fixed time. The app has the push entitlement but sends no push in this version.\n\nBackground audio: play any surah from the Read tab (Listen), then lock the phone; the recitation goes on with controls on the Lock Screen."
    }
  }
};

const localPath = path.join(__dirname, 'store.review.local.json');
if (fs.existsSync(localPath)) {
  const local = JSON.parse(fs.readFileSync(localPath, 'utf8'));
  Object.assign(config.apple.review, { demoPassword: local.demoPassword, phone: local.phone });
}

module.exports = config;
