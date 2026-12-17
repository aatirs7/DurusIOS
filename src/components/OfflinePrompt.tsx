import { usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Modal, View } from "react-native";

import { Button } from "@/components/Button";
import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { claimOverlay, releaseOverlay } from "@/lib/overlay";
import { canPlayWordAudio, playedThisLaunch } from "@/lib/wordAudio";
import { recitationCredit, syncOfflineRecitation } from "@/quran/offlineAudio";
import { reciterSize, surahSize } from "@/quran/reciters";
import { quranApiConfigured } from "@/quran/remote";
import { SURAHS } from "@/quran/tanzil";
import { keepSurah } from "@/settings/surahDownload";
import { usePrefs } from "@/state/prefs";
import { useSession } from "@/state/session";
import { space } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";

/*
  Asked once: keep the recitation on this phone? Quran Foundation allows
  stored recitation only when the learner chooses it, so this is the one
  question: the surah being read, the whole Quran (it downloads and stays
  current on its own, like the translations), or neither. Any answer is
  final and the card says so (Samir, 17 Dec: "Not now" read as if it would
  ask again); Settings has the switch either way. On builds that can play audio.

  Never on the first launch's first minutes (owner, 14 Dec: the first
  pop-ups were jarring). It waits for a moment where it means something:
  arriving in the reader, once its guide has been seen, on the second
  reader visit or after any recitation has played. A couple of seconds
  after the reader settles, and only if nothing else is showing.
*/
const useStyles = makeStyles((t) => ({
  scrim: { flex: 1, justifyContent: "center", padding: space(3), backgroundColor: t.dark ? "rgba(8,10,16,0.55)" : "rgba(20,30,60,0.28)" },
  card: { borderRadius: 28, padding: space(3), gap: space(1.5) },
}));

/* Arriving in the reader is the moment, once its guide is out of the way and this is a second visit or recitation has played. */
export function offlineMoment(p: { readerGuideSeen: boolean; readerOpens: number; played: boolean }): boolean {
  return p.readerGuideSeen && (p.readerOpens >= 2 || p.played);
}

export function OfflinePrompt() {
  const s = useStyles();
  const asked = usePrefs((st) => st.offlineAudio);
  const hydrated = usePrefs((st) => st._hydrated);
  const onboarded = useSession((st) => st.onboardedAt) !== null;
  const [show, setShow] = useState(false);
  const path = usePathname() ?? "";
  const inReader = path.startsWith("/surah/");
  const surah = Number(path.split("/")[2]) || 1;
  /* Each arrival in the reader, counted once (moving between surahs inside it does not count). */
  const [arrival, setArrival] = useState(0);
  const wasIn = useRef(false);
  useEffect(() => {
    if (inReader && !wasIn.current) {
      usePrefs.getState().noteReaderOpen();
      setArrival((a) => a + 1);
    }
    wasIn.current = inReader;
  }, [inReader]);

  useEffect(() => {
    if (!arrival || !inReader || !hydrated || asked !== null || !onboarded || !canPlayWordAudio() || !quranApiConfigured()) return;
    const st = usePrefs.getState();
    if (!offlineMoment({ readerGuideSeen: (st.tipsSeen ?? []).includes("reader"), readerOpens: st.readerOpens ?? 0, played: playedThisLaunch() })) return;
    /* Waits its turn if a page guide is showing. */
    const tryOpen = () => {
      if (claimOverlay("offline")) setShow(true);
      else id = setTimeout(tryOpen, 2000);
    };
    let id = setTimeout(tryOpen, 2500);
    return () => clearTimeout(id);
    /* Once per arrival: leaving the reader before it shows cancels it. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrival, inReader]);

  const answer = (a: OfflineAnswer) => {
    const on = a === "all";
    const { setOfflineAudio, translationId, reciterId } = usePrefs.getState();
    setOfflineAudio(on, reciterId ?? 7);
    setShow(false);
    releaseOverlay("offline");
    if (a === "surah") keepSurah(surah);
    if (on) syncOfflineRecitation(translationId, reciterId ?? 7);
  };

  return (
    <Modal visible={show} transparent animationType="slide" onRequestClose={() => answer("none")}>
      <View style={s.scrim}>
        <OfflineCard surah={surah} onAnswer={answer} />
      </View>
    </Modal>
  );
}

export type OfflineAnswer = "surah" | "all" | "none";

/* The question itself, also shown by Preview prompts (src/app/prompts.tsx). Slides, never fades: glass under a fade draws wrong. */
export function OfflineCard({ surah, onAnswer }: { surah: number; onAnswer: (a: OfflineAnswer) => void }) {
  const s = useStyles();
  const reciterId = usePrefs((st) => st.reciterId) ?? 7;
  const name = SURAHS[surah - 1]?.en ?? SURAHS[0].en;
  return (
    <Glass style={s.card}>
      <Text variant="pageTitle" style={{ textAlign: "center" }}>
        Listen offline?
      </Text>
      <Text color="inkSoft" style={{ textAlign: "center" }}>
        {`Keep the recitation on this phone and it plays without a connection. ${name}: ${surahSize(surah, reciterId).toLowerCase()}. The whole Quran: about ${reciterSize(reciterId)}, so Wi-Fi is best.`}
      </Text>
      <Text variant="label" color="inkFaint" style={{ textAlign: "center" }}>
        {recitationCredit(reciterId)}
      </Text>
      <View style={{ gap: space(1), paddingTop: space(1) }}>
        <Button label={`Only ${name}`} onPress={() => onAnswer("surah")} />
        <Button label="The whole Quran" variant="quiet" onPress={() => onAnswer("all")} />
        <Button label="Don't download" variant="quiet" onPress={() => onAnswer("none")} />
      </View>
      <Text variant="label" color="inkFaint" style={{ textAlign: "center" }}>
        You will not be asked again. It is in Settings, This phone.
      </Text>
    </Glass>
  );
}
