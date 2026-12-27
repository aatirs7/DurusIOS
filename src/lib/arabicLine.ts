import { Platform } from "react-native";

/*
  A short Arabic name (a surah, a lesson stage) that must stay on one line.

  Amiri draws the words of a line a little closer together than it draws each
  word alone. Android measures the line the first way and breaks it the
  second, so a box that fits its text exactly came out a hair too narrow and
  the last word dropped to a second line, or out of sight. A space that never
  breaks keeps them together. For names only, never for Quran text; iOS gets
  the words exactly as they are.
*/
export function arabicLine(name: string): string {
  return Platform.OS === "android" ? name.replace(/ /g, "\u00a0") : name;
}
