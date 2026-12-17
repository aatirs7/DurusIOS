import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { BackBar } from "@/components/BackBar";
import { Button } from "@/components/Button";
import { LevelRing } from "@/components/LevelRing";
import { RecitedAyah, markLine } from "@/components/RecitedAyah";
import { useFollowScroll } from "@/components/useFollowScroll";
import { ReciteModel } from "@/components/ReciteModel";
import { Screen } from "@/components/Screen";
import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { ayahKey, useRecite } from "@/recite/useRecite";
import { usePrefs } from "@/state/prefs";
import { passageKey, useRevision } from "@/state/revision";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";
import { count } from "@/lib/usage";

/*
  Recite a passage and Durus follows along, word by word: the word you are on
  in lapis, anything to check underlined in clay. With "Hide the words" on,
  the passage starts as blanks and fills in as you say it, for practising
  from memory. At the end the learner says how it went, which spaces the
  passage's next revision (src/state/revision.ts). Marking memorized is the
  memorization test's job (src/app/memorize-test.tsx), never a self-report.

  Opened from the reader's ayah bar, from Revise, or with
  ?surah=67&from=1&to=10&hide=1.
*/

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: MARGIN, gap: space(2.5) },
  ayah: { fontFamily: FONTS.quran, fontSize: 26, lineHeight: 56, color: t.colors.ink, textAlign: "right", writingDirection: "rtl" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space(2) },
  num: { alignSelf: "flex-start" },
  rule: { height: 1, backgroundColor: t.colors.rule },
  dock: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: space(1) },
  mic: { width: 76, height: 76, borderRadius: 38, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapis },
  ring: { position: "absolute", width: 76, height: 76, borderRadius: 38, backgroundColor: t.colors.lapis },
  card: { borderRadius: 20, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.rule, padding: space(2.5), gap: space(1.25) },
}));

export default function Recite() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const q = useLocalSearchParams<{ surah?: string; from?: string; to?: string; hide?: string }>();
  const surah = Math.min(114, Math.max(1, Number(q.surah) || 1));
  const meta = SURAHS[surah - 1];
  const from = Math.min(meta.ayahs, Math.max(1, Number(q.from) || 1));
  const to = Math.min(meta.ayahs, Math.max(from, Number(q.to) || from));
  const [hide, setHide] = useState(q.hide === "1");
  const passage = useMemo(() => ({ surah, fromAyah: from, toAyah: to }), [surah, from, to]);
  const tajweed = usePrefs((st) => st.reciteTajweed);
  const setTajweed = usePrefs((st) => st.setReciteTajweed);
  const r = useRecite(passage, { tajweed });
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState<null | "good" | "work">(null);
  const record = useRevision((st) => st.record);

  const ayahs = useMemo(() => Array.from({ length: to - from + 1 }, (_, i) => ({ n: from + i, words: ayahForDisplay(meta.start + from + i - 1).split(" ") })), [meta.start, from, to]);
  const on = (r.phase === "listening" || r.phase === "starting") && !done;
  /* Follow the reciter down the page. */
  const atAyah = r.word ? ayahs.find((x) => x.n === r.word!.ayah && r.word!.surah === surah) : undefined;
  const follow = useFollowScroll(on, atAyah ? `${surah}:${atAyah.n}` : null, atAyah && r.word ? r.word.word / atAyah.words.length : 0);

  /* Said through to the last word: finish on its own. */
  const last = ayahs[ayahs.length - 1];
  const reachedEnd = (r.heard[`${surah}:${last.n}`] ?? 0) >= last.words.length;
  const { phase, stop } = r;
  useEffect(() => {
    if (!reachedEnd || phase !== "listening") return;
    const id = setTimeout(() => void stop().then(() => setDone(true)), 1200);
    return () => clearTimeout(id);
  }, [reachedEnd, phase, stop]);

  const begin = () => {
    setDone(false);
    setSaved(null);
    count("recite:check");
    void r.start();
  };
  const end = async () => {
    await r.stop();
    setDone(true);
  };
  const judge = (good: boolean) => {
    haptics.hold();
    record(passageKey(surah, from, to), good);
    setSaved(good ? "good" : "work");
  };

  const marks = r.shownMarks;
  const status =
    r.phase === "denied"
      ? "Allow the microphone for Durus in Settings to recite."
      : r.phase === "error"
        ? (r.error ?? "Listening did not start.")
        : on
          ? r.tracker === "locked"
            ? "Following you"
            : "Listening. Start from the first ayah."
          : "";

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
            Reciting needs the latest version of Durus from the App Store.
          </Text>
        ) : r.model.kind !== "ready" ? (
          <ReciteModel />
        ) : (
          <>
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text>Hide the words</Text>
                <Text variant="label" color="inkSoft">
                  They appear as you say them
                </Text>
              </View>
              <Switch value={hide} onValueChange={setHide} disabled={on} trackColor={{ true: theme.colors.lapis, false: theme.colors.rule }} />
            </View>
            {/* Tajweed notes as well as memorization slips (Tilawa's Pronunciation Mode), dotted in saffron. */}
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text>Check my tajweed</Text>
                <Text variant="label" color="inkSoft">
                  Notes on letters, madd, shadda and ghunna
                </Text>
              </View>
              <Switch value={tajweed} onValueChange={setTajweed} disabled={on} trackColor={{ true: theme.colors.lapis, false: theme.colors.rule }} />
            </View>

            {done && !on ? (
              <View style={s.card}>
                <Text style={{ textAlign: "center" }}>{marks.length === 0 ? "Nothing to check." : `${marks.length} ${marks.length === 1 ? "place" : "places"} to check`}</Text>
                {marks.map((m) => (
                  <Text key={m.id} variant="label" color="inkSoft">
                    {markLine(m)}
                  </Text>
                ))}
                <Text variant="label" color="inkFaint" style={{ textAlign: "center" }}>
                  The marks are hints and can be wrong. How did it go?
                </Text>
                {saved ? (
                  <>
                    <Text color="lapis" style={{ textAlign: "center" }}>
                      {saved === "good" ? "Saved. It will come back for revision later." : "Saved. It will come back tomorrow."}
                    </Text>
                    <Button label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace("/read"))} />
                  </>
                ) : (
                  <>
                    <Button label="I had it" onPress={() => judge(true)} />
                    <Button label="Needs work" variant="quiet" onPress={() => judge(false)} />
                  </>
                )}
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
                    hide={hide && !done}
                    heard={r.heard[key] ?? 0}
                    current={r.word && ayahKey(r.word) === key && on ? r.word.word : null}
                    marks={marks.filter((m) => ayahKey(m.at) === key)}
                  />
                  <Text variant="label" color="inkFaint" style={s.num}>{`${surah}:${a.n}`}</Text>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      {r.available && r.model.kind === "ready" ? (
        <View style={[s.dock, { bottom: insets.bottom + space(2) }]} pointerEvents="box-none">
          {status ? (
            /* On glass: it sits over the ayahs. */
            <Glass style={{ borderRadius: RADIUS.pill, overflow: "hidden", paddingVertical: space(0.75), paddingHorizontal: space(1.75), marginHorizontal: MARGIN }}>
              <Text variant="label" style={{ textAlign: "center" }}>
                {status}
              </Text>
            </Glass>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={on ? "Stop" : "Start reciting"} onPress={on ? () => void end() : begin} disabled={r.phase === "stopping"}>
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
