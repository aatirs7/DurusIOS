import { Alert } from "react-native";

import { downloadSurahs, removeSurahRecitation } from "@/quran/offlineAudio";
import { surahSize } from "@/quran/reciters";
import { SURAHS } from "@/quran/tanzil";
import { usePrefs } from "@/state/prefs";

/* Keep one surah's recitation on the phone, in the voice listened to. Choosing it answers the offline question, so that is not asked again. */
export function keepSurah(surah: number) {
  const st = usePrefs.getState();
  if (st.offlineAudio === null) st.setOfflineAudio(false);
  downloadSurahs([surah], st.translationId, st.reciterId ?? 7);
}

/* From the surah's title: says the size first, as a long one is large. */
export function askKeepSurah(surah: number) {
  Alert.alert(`Download ${SURAHS[surah - 1].en}?`, `It then plays without a connection. It is ${surahSize(surah, usePrefs.getState().reciterId ?? 7)}.`, [
    { text: "Cancel", style: "cancel" },
    { text: "Download", onPress: () => keepSurah(surah) },
  ]);
}

/* `arriving`: still downloading, so this stops it. */
export function askRemoveSurah(surah: number, arriving: boolean) {
  const name = SURAHS[surah - 1].en;
  Alert.alert(arriving ? `Stop downloading ${name}?` : `Remove ${name}?`, arriving ? "Nothing of it is kept." : "Its recitation is removed from this phone. Listening will need a connection.", [
    { text: arriving ? "Keep going" : "Cancel", style: "cancel" },
    { text: arriving ? "Stop" : "Remove", style: "destructive", onPress: () => removeSurahRecitation(surah, usePrefs.getState().reciterId ?? 7) },
  ]);
}
