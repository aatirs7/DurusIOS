import { Platform } from "react-native";

import { liveAvailable, studioOpen } from "@/widgets/sync";

/*
  Every setting, by the words someone would look for it with (owner, 18 Dec:
  "everything is so hidden", after a friend could not find how to use Durus
  offline). The search box on the Settings hub looks here and opens the page
  the setting is on. `where` says where that is. A setting that lives in the
  reader (it is about the page being read) says so, and opens Read.
*/
export type Found = { label: string; where: string; href: string; words: string };

const PAGE = {
  offline: { where: "Offline and recitation", href: "/settings/offline" },
  learning: { where: "Arabic course", href: "/settings/learning" },
  reminders: { where: "Reminders", href: "/settings/reminders" },
  prayer: { where: "Prayer times", href: "/settings/prayer" },
  phone: { where: "Backup, haptics and motion", href: "/settings/phone" },
  account: { where: "Account and data", href: "/settings/account" },
  help: { where: "About and help", href: "/settings/help" },
  studio: { where: "Barakah, Widgets", href: "/widgets" },
  reader: { where: "In the reader: open a surah and tap Aa", href: "/read" },
} as const;

const e = (label: string, page: keyof typeof PAGE, words = ""): Found => ({ label, ...PAGE[page], words });

export const SETTINGS_INDEX: readonly Found[] = [
  e("Use Durus offline", "offline", "offline download airplane no internet connection wifi data save keep"),
  e("Download the recitation", "offline", "offline audio download keep whole quran storage space mb"),
  e("Reciter", "offline", "qari voice audio sheikh recitation listen mishary"),
  e("Remove downloaded surahs", "offline", "delete storage space free audio"),
  e("Translation", "reader", "english meaning language"),
  e("Translation after each ayah", "offline", "spoken translation audio english urdu read aloud voice listen"),
  e("Script and text size", "reader", "font arabic uthmani indopak bigger smaller size"),
  e("Tajweed colors", "reader", "colour rules"),
  e("Book", "learning", "madinah book 1 2 3 course"),
  e("Current lesson", "learning", "lesson change skip"),
  e("New words a day", "learning", "daily pace words"),
  e("Most reviews a day", "learning", "limit cap review"),
  e("How you are asked", "learning", "arabic english direction typing multiple choice"),
  e("Show harakat", "learning", "vowels tashkeel"),
  e("Speed drill", "learning", "time per word timer"),
  e("Morning adhkar reminder", "reminders", "notification dhikr"),
  e("Study reminder", "reminders", "notification time daily"),
  e("Try a reminder now", "reminders", "test notification"),
  e("Location", "prayer", "city place prayer times"),
  e("Calculation method", "prayer", "isna mwl umm al qura fajr angle"),
  e("Asr", "prayer", "hanafi shafi"),
  e("Next prayer on the Lock Screen", "prayer", "live activity countdown widget"),
  e("Widget studio", "studio", "widget widgets colour color colors theme look design build your own custom effects background arabic dots home screen lock screen hadith"),
  e("Back up my progress", "phone", "backup restore reinstall new phone"),
  e("Open where I left off", "phone", "resume restart place page home save state continue last"),
  e("Haptics", "phone", "vibration vibrate tap feel"),
  e("Reduce motion", "phone", "animation"),
  e("Show tips again", "phone", "help guide tutorial"),
  e("Share usage counts", "phone", "analytics privacy tracking"),
  e("Send a problem report", "phone", "bug log crash"),
  e("Sign in or out", "account", "login logout account email"),
  e("Sync", "account", "cloud progress another phone"),
  e("Export my data", "account", "download json"),
  e("Delete my account", "account", "remove erase"),
  e("Privacy policy", "help", ""),
  e("Support and email", "help", "contact help question"),
  e("Report a problem", "help", "bug feedback"),
  e("Run setup again", "help", "onboarding start over"),
  e("About Durus", "help", "version credits licenses"),
];

/* What matches what was typed: every word typed has to be in the name or its words. Names that start with it come first. */
export function findSettings(typed: string, index: readonly Found[] = SETTINGS_INDEX): Found[] {
  const parts = typed.toLowerCase().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return [];
  const hit = index.filter((x) => {
    /* Hidden with the widget studio (src/widgets/sync.ts studioOpen). */
    if (x.href === "/widgets" && !studioOpen()) return false;
    /* Android has no Live Activity. */
    if (Platform.OS === "android" && x.label === "Next prayer on the Lock Screen" && !liveAvailable()) return false;
    const hay = `${x.label} ${x.words} ${x.where}`.toLowerCase();
    return parts.every((p) => hay.includes(p));
  });
  const first = (x: Found) => (x.label.toLowerCase().startsWith(parts[0]) ? 0 : x.label.toLowerCase().includes(parts[0]) ? 1 : 2);
  return hit.sort((a, b) => first(a) - first(b)).slice(0, 8);
}
