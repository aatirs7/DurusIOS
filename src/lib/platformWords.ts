import { Platform } from "react-native";

/*
  The few lines that name the phone's own things (the store, the settings
  app, widgets), worded for the phone they are read on. The iOS wording is
  what the App Store build has always said, letter for letter; Android gets
  its own, and nothing that is not true there (no widgets, no Lock Screen
  countdown, and a backup that is tied to the account, not the phone).
*/
const android = Platform.OS === "android";

/* Shown where reciting is not in this build. */
export const RECITE_NEEDS = android ? "Reciting is not on Android yet." : "Reciting needs the latest version of Durus from the App Store.";

/* The phone's settings app, by the name its owner knows it by. */
export const SYSTEM_SETTINGS = android ? "Settings" : "iOS Settings";

/* Under Prayer times in settings. */
export function prayerFooter(hadith: boolean): string {
  if (android) return "Worked out on this phone from where you are.";
  return `Worked out on this phone from where you are. Add the widgets from the Home Screen or Lock Screen: press and hold, then Edit or Customize, and look for Durus.${hadith ? " The Lock Screen also has a daily hadith." : ""}`;
}
export const PRAYER_PLACE_HINT = android ? "For prayer times" : "For prayer times and the widgets";

/*
  What the progress backup promises. On an iPhone the backup key lives in the
  keychain and outlasts the app; on Android it is erased with the app, so only
  a signed in account brings the marks back.
*/
export function backupLine(signedIn: boolean): string {
  if (android) return `Marks, passed tests and bookmarks, backed up.${signedIn ? " Signed in, so they follow you to a new phone." : " Sign in to keep them if you delete the app or change phone."}`;
  return `Marks, passed tests and bookmarks, kept safe if you delete the app.${signedIn ? " Signed in, so they follow you to a new phone." : " Sign in to bring them to a new phone."}`;
}
