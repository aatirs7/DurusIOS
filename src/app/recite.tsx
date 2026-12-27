import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { BackBar } from "@/components/BackBar";
import { EYE, EYE_OFF, NextAyah, NextAyahLabel } from "@/components/AlongBar";
import { Glass } from "@/components/Glass";
import { LevelRing } from "@/components/LevelRing";
import { VowelNotes, RecitedAyah } from "@/components/RecitedAyah";
import { useFollowScroll } from "@/components/useFollowScroll";
import { ReciteModel } from "@/components/ReciteModel";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { RECITE_NEEDS } from "@/lib/platformWords";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { ayahKey } from "@/recite/marks";
import { useAlong } from "@/recite/useAlong";
import { dueAt, passageKey, useRevision } from "@/state/revision";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";
import { count } from "@/lib/usage";

/*
  Recite a passage from memory: the words are hidden and appear as you say
  them, the one you are on in lapis, anything to check underlined in clay.
  One small glass button shows or hides the words (owner, 17 Dec: the two
  switches and the card asking how it went are gone). What was heard decides
  the passage's next revision (src/state/revision.ts): all of it with nothing
  to check sends it further out, something to check brings it back tomorrow.
  Ayahs said with the words hidden are marked memorized (src/recite/useAlong.ts).

  Opened from the reader's ayah bar, from Revise, or with
  ?surah=67&from=1&to=10; &hide=0 opens with the words showing (practice).
*/

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: MARGIN, gap: space(2.5) },
  ayah: { fontFamily: FONTS.quran, fontSize: 26, lineHeight: 56, color: t.colors.ink, textAlign: "right", writingDirection: "rtl" },
  pill: { alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 7, height: 38, borderRadius: 19, paddingHorizontal: space(2), overflow: "hidden" },
  num: { alignSelf: "flex-start" },
  rule: { height: 1, backgroundColor: t.colors.rule },
  dock: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: space(1) },
  mic: { width: 76, height: 76, borderRadius: 38, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapis },
  ring: { position: "absolute", width: 76, height: 76, borderRadius: 38, backgroundColor: t.colors.lapis },
}));

export default function Recite() {
  const s = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const q = useLocalSearchParams<{ surah?: string; from?: string; to?: string; hide?: string }>();
  const surah = Math.min(114, Math.max(1, Number(q.surah) || 1));
  const meta = SURAHS[surah - 1];
  const from = Math.min(meta.ayahs, Math.max(1, Number(q.from) || 1));
  const to = Math.min(meta.ayahs, Math.max(from, Number(q.to) || from));
  const along = useAlong(q.hide !== "0");
  const { r, hide, result, leave } = along;
  const on = along.on;
  const record = useRevision((st) => st.record);
  const key = passageKey(surah, from, to);
  const entry = useRevision((st) => st.log[key]);

  const ayahs = useMemo(() => Array.from({ length: to - from + 1 }, (_, i) => ({ n: from + i, words: ayahForDisplay(meta.start + from + i - 1).split(" ") })), [meta.start, from, to]);
  /* Follow the reciter down the page. */
  const atAyah = r.word ? ayahs.find((x) => x.n === r.word!.ayah && r.word!.surah === surah) : undefined;
  const follow = useFollowScroll(on, atAyah ? `${surah}:${atAyah.n}` : null, atAyah && r.word ? r.word.word / atAyah.words.length : 0);

  useEffect(() => leave, [leave]);
  useEffect(() => {
    if (!result || !result.said || (!result.whole && result.toCheck === 0)) return;
    haptics.hold();
    /* Read with the words showing, it is practice: it says nothing about memory. */
    if (!result.unseen) return;
    record(key, result.whole);
    follow.ref.current?.scrollTo({ y: 0, animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  const begin = () => {
    count("recite:check");
    along.start({ surah, fromAyah: from, toAyah: to }, hide);
  };

  const marks = r.shownMarks;
  const days = entry ? Math.max(1, Math.round((dueAt(entry) - entry.last) / 86_400_000)) : 1;
  const back = days === 1 ? "Comes back tomorrow" : `Comes back in ${days} days`;
  const ended =
    !result || !result.said
      ? null
      : result.toCheck > 0
        ? { title: `${result.toCheck} ${result.toCheck === 1 ? "word" : "words"} to check`, note: result.unseen ? `Underlined below. ${back}.` : "Underlined below." }
        : result.whole
          ? { title: result.vowels > 0 ? `${result.vowels} ${result.vowels === 1 ? "sound" : "sounds"} to check` : "No mistakes found", note: result.unseen ? `${result.fresh ? "Marked memorized. " : ""}${back}.` : "Recite it with the words hidden to mark it memorized." }
          : { title: "No mistakes so far", note: result.credited.length > 0 && result.fresh ? "What you recited is marked memorized." : "Recite it all to finish." };
  const trouble = r.phase === "denied" ? "Allow the microphone for Durus in Settings to recite." : r.phase === "error" ? (r.error ?? "Listening did not start.") : !on ? r.stalled : null;

  return (
    <Screen>
      <BackBar fallback="/read" />
      <ScrollView showsVerticalScrollIndicator={false} ref={follow.ref} {...follow.scrollProps} contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 150 }]}>
        <View style={{ alignItems: "center", gap: 2 }}>
          <Text variant="pageTitle" style={{ textAlign: "center" }}>
            {meta.en}
          </Text>
          <Text variant="label" color="inkSoft">{from === to ? `Ayah ${from}` : `Ayahs ${from} to ${to}`}</Text>
        </View>

        {!r.available ? (
          <Text color="inkSoft" style={{ textAlign: "center" }}>
            {RECITE_NEEDS}
          </Text>
        ) : r.model.kind !== "ready" ? (
          <ReciteModel />
        ) : (
          <>
            {/* Once it ends the words all show, and how it went takes the button's place. */}
            {ended ? null : (
              <Pressable
                accessibilityRole="switch"
                accessibilityLabel="Hide the words"
                accessibilityState={{ checked: hide }}
                hitSlop={6}
                onPress={() => {
                  haptics.select();
                  along.toggleHide();
                }}
              >
                <Glass interactive style={s.pill}>
                  <Svg width={17} height={17} viewBox="0 0 24 24">
                    <Path d={hide ? EYE_OFF : EYE} stroke={theme.colors.lapis} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </Svg>
                  <Text variant="label">{hide ? "Words hidden" : "Words showing"}</Text>
                </Glass>
              </Pressable>
            )}

            {ended ? (
              <View style={{ alignItems: "center", gap: 2 }}>
                <Text color={result && result.toCheck > 0 ? "clay" : "lapis"} style={{ textAlign: "center" }}>
                  {ended.title}
                </Text>
                <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                  {ended.note}
                </Text>
              </View>
            ) : null}

            {ayahs.map((a, i) => {
              const key = `${surah}:${a.n}`;
              return (
                <View key={a.n} style={{ gap: space(1) }} onLayout={follow.layoutFor(key)}>
                  {i > 0 ? <View style={s.rule} /> : null}
                  <RecitedAyah
                    words={a.words}
                    style={s.ayah}
                    hide={hide && !ended}
                    heard={along.seen[key] ?? 0}
                    current={r.word && ayahKey(r.word) === key && on ? r.word.word : null}
                    marks={marks.filter((m) => ayahKey(m.at) === key)}
                  />
                  <VowelNotes marks={marks.filter((m) => ayahKey(m.at) === key)} words={a.words} />
                  <Text variant="label" color="inkFaint" style={s.num}>{`${surah}:${a.n}`}</Text>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      {r.available && r.model.kind === "ready" ? (
        <View style={[s.dock, { bottom: insets.bottom + space(2) }]} pointerEvents="box-none">
          {trouble ? (
            <Glass style={s.pill}>
              <Text variant="label">{trouble}</Text>
            </Glass>
          ) : null}
          {on && hide ? (
            <NextAyah onPress={along.peek}>
              <Glass interactive style={s.pill}>
                <NextAyahLabel />
              </Glass>
            </NextAyah>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={on ? "Stop" : "Start reciting"} onPress={on ? () => void along.stop() : begin} disabled={along.ending || r.phase === "stopping"}>
            {on ? <LevelRing level={r.level} style={s.ring} base={0.12} gain={0.25} from={1.08} grow={0.4} /> : null}
            <View style={s.mic}>
              <Svg width={30} height={30} viewBox="0 0 24 24">
                {on ? (
                  <Path d="M8 8h8v8H8z" fill={theme.colors.paper} />
                ) : (
                  <>
                    <Path d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z" fill={theme.colors.paper} />
                    <Path d="M6 11a6 6 0 0 0 12 0M12 17v3.5" stroke={theme.colors.paper} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                  </>
                )}
              </Svg>
            </View>
          </Pressable>
        </View>
      ) : null}
    </Screen>
  );
}
