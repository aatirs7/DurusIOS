import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Arabic } from "@/components/Arabic";
import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { canShowNote, skillsForStage, wordAudioUrl } from "@/data/wordsContent";
import { canPlayWordAudio, playWordAudio } from "@/lib/wordAudio";
import { playWordFromDownload } from "@/quran/offlineAudio";
import { usePrefs } from "@/state/prefs";
import { RADIUS, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/* What a Quranic Words session and a stage's test (WordsTest) both draw. */

const useStyles = makeStyles((t) => ({
  center: { textAlign: "center" },
  face: { fontFamily: FONTS.quran },
  listen: { flexDirection: "row", alignItems: "center", gap: space(1), paddingHorizontal: space(2), paddingVertical: space(1), borderRadius: RADIUS.pill },
  skill: {
    width: "100%",
    borderTopWidth: 1,
    borderTopColor: t.colors.rule,
    paddingTop: space(1.5),
    gap: space(0.75),
    alignItems: "center",
  },
  example: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(1.5) },
}));

/* The parts of words a stage teaches (wa-, bi-, al-): shown before its first word, since they count as taught from then on. */
export function WordParts({ stage }: { stage: number }) {
  const s = useStyles();
  const skills = skillsForStage(stage);
  if (skills.length === 0) return null;
  return (
    <>
      <Text variant="eyebrow" color="inkSoft" style={{ marginTop: space(1) }}>
        Parts of words in this stage
      </Text>
      {skills.map((k) => (
        <View key={k.id} style={s.skill}>
          <Text style={s.center}>{k.label}</Text>
          {k.examples.map((e) => (
            <View key={e.ref} style={s.example}>
              <Text color="inkSoft">{e.gloss.trim()}</Text>
              <Arabic variant="inline" style={s.face}>
                {e.arabic}
              </Arabic>
            </View>
          ))}
          {canShowNote(k.note) ? <Text color="inkSoft">{k.note.text}</Text> : null}
        </View>
      ))}
    </>
  );
}

/*
  The word as Quran Foundation's reciter says it: played once as it appears,
  and again on a tap. Streamed, not stored. Only on builds with the audio
  module; older builds show nothing here.
*/
export function Listen({ path }: { path: string | null }) {
  const s = useStyles();
  const theme = useTheme();
  const url = wordAudioUrl(path);
  const can = !!url && canPlayWordAudio();
  /* From a downloaded verse when there is one (offline), else streamed. */
  const hear = () => {
    const { reciterId, translationId } = usePrefs.getState();
    void playWordFromDownload(path, reciterId ?? 7, translationId).then((ok) => ok || playWordAudio(url));
  };
  useEffect(() => {
    if (can) hear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [can, url]);
  if (!can) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Listen" onPress={hear} hitSlop={8}>
      <Glass interactive style={s.listen}>
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="none" stroke={theme.colors.lapis} strokeWidth={1.7} strokeLinejoin="round" />
          <Path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" fill="none" stroke={theme.colors.lapis} strokeWidth={1.7} strokeLinecap="round" />
        </Svg>
        <Text variant="label">Listen</Text>
      </Glass>
    </Pressable>
  );
}
