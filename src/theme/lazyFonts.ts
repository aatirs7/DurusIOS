import { Amiri_400Regular_Italic } from "@expo-google-fonts/amiri";
import { Lateef_400Regular } from "@expo-google-fonts/lateef";
import { NotoNaskhArabic_400Regular } from "@expo-google-fonts/noto-naskh-arabic";
import { ScheherazadeNew_400Regular } from "@expo-google-fonts/scheherazade-new";
import * as Font from "expo-font";
import { useEffect, useState } from "react";

/*
  Reader-only typefaces, loaded the first time they are wanted rather than at
  launch (performance review, 16 Dec: ten fonts held the first frame). Until
  one is ready the reader shows Amiri Quran, which is always loaded.
*/
const LAZY: Record<string, number> = {
  /* Amiri's slanted Latin, for the gift's welcome (src/gift). */
  Amiri_400Regular_Italic,
  ScheherazadeNew_400Regular,
  NotoNaskhArabic_400Regular,
  Lateef_400Regular,
  /* The King Fahd Complex's mushaf face, for the mushaf pages only. Its licence: free to use and
     distribute, never modified. In the app, so a page needs no font download (owner, 17 Dec). */
  /* AlQuran IndoPak by QuranWBW, from Quran Foundation, whose terms let an app include it with credit (About). */
  AlQuranIndoPak: require("../../assets/fonts/AlQuranIndoPak.ttf"),
  UthmanicHafs: require("../../assets/fonts/UthmanicHafs1Ver18.ttf"),
};

export function isLazyFont(family: string): boolean {
  return family in LAZY;
}

function ready(family: string): boolean {
  return !isLazyFont(family) || Font.isLoaded(family);
}

/* True once every family asked for can be drawn; loads the ones that are not yet. */
export function useFontsReady(families: string[]): boolean {
  const key = families.join("|");
  const [, bump] = useState(0);
  const all = families.every(ready);
  useEffect(() => {
    if (all) return;
    let alive = true;
    const want = Object.fromEntries(families.filter((f) => !ready(f)).map((f) => [f, LAZY[f]]));
    Font.loadAsync(want)
      .catch(() => undefined)
      .then(() => alive && bump((n) => n + 1));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, all]);
  return all;
}

export const LAZY_FAMILIES = Object.keys(LAZY);
