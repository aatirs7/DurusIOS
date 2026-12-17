import { useEffect } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Button } from "@/components/Button";
import { LevelRing } from "@/components/LevelRing";
import { RecitedAyah } from "@/components/RecitedAyah";
import { ReciteModel } from "@/components/ReciteModel";
import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { useRecite } from "@/recite/useRecite";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Recite to find: recite any ayah and Durus finds it, the word you are on
  lighting up as you go, then opens the reader there. Everything is heard on
  the phone.

  A small sheet rather than a page (the owner, 14 Dec 2026: a whole page for
  this is too much). It starts listening as it opens, since tapping the
  waveform already said "listen". The mic in its corner stops and starts
  again; what was found grows the sheet.
*/

const MIC = 48;

const useStyles = makeStyles((t) => ({
  head: { flexDirection: "row", alignItems: "center", gap: space(1.75), paddingHorizontal: MARGIN, paddingBottom: space(2) },
  mic: { width: MIC, height: MIC, borderRadius: MIC / 2, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapis },
  ring: { position: "absolute", width: MIC, height: MIC, borderRadius: MIC / 2, backgroundColor: t.colors.lapis },
  body: { paddingHorizontal: MARGIN, paddingBottom: space(1), gap: space(2) },
  found: { borderRadius: 20, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.rule, padding: space(2.5), gap: space(1.5) },
  ayah: { fontFamily: FONTS.quran, fontSize: 26, lineHeight: 54, color: t.colors.ink, textAlign: "right", writingDirection: "rtl" },
}));

export function ReciteFind({ visible, onClose, onOpen }: { visible: boolean; onClose: () => void; onOpen: (surah: number, ayah?: number) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const r = useRecite(null);
  const ready = r.model.kind === "ready";
  const on = r.phase === "listening" || r.phase === "starting";
  const found = r.word && (r.tracker === "locked" || r.tracker === "ambiguous") ? r.word : null;
  const meta = found ? SURAHS[found.surah - 1] : null;
  const { start, stop } = r;

  /* Opening listens at once (and again once a first download finishes); closing always lets go of the microphone. */
  useEffect(() => {
    if (visible && ready) void start();
    if (!visible) void stop();
  }, [visible, ready, start, stop]);

  const close = () => {
    void stop();
    onClose();
  };
  const open = (surah: number, ayah?: number) => {
    void stop();
    onOpen(surah, ayah);
  };

  const line =
    r.phase === "denied"
      ? "Allow the microphone for Durus in Settings to recite."
      : r.phase === "error"
        ? (r.error ?? "Listening did not start.")
        : !ready
          ? "A one-time download first."
          : !on
            ? "Tap the mic and recite, from anywhere in the Quran."
            : r.tracker === "locked"
              ? "Found it. Keep going, or open it."
              : r.tracker === "ambiguous"
                ? "Narrowing it down. Keep reciting."
                : "Listening…";

  const head = (
    <View style={s.head}>
      {ready ? (
        <Pressable accessibilityRole="button" accessibilityLabel={on ? "Stop listening" : "Start listening"} onPress={on ? () => void stop() : () => void start()} hitSlop={6}>
          {on ? <LevelRing level={r.level} style={s.ring} base={0.14} gain={0.26} from={1.12} grow={0.4} /> : null}
          <View style={s.mic}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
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
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 17 }}>Recite to find</Text>
        <Text variant="label" color={r.phase === "denied" || r.phase === "error" ? "clay" : "inkSoft"}>
          {line}
        </Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={12}>
        <Svg width={16} height={16} viewBox="0 0 24 24">
          <Path d="M6 6l12 12M18 6L6 18" stroke={theme.colors.inkSoft} strokeWidth={1.8} strokeLinecap="round" fill="none" />
        </Svg>
      </Pressable>
    </View>
  );

  const hasBody = !ready || (found && meta);
  return (
    <Sheet visible={visible} onClose={close} head={head} background={theme.colors.paper} accessibilityLabel="Recite to find">
      {hasBody ? (
        <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
          {!ready ? <ReciteModel /> : null}
          {ready && found && meta ? (
            <View style={s.found}>
              <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                {`${meta.en}, ${meta.meaning}`}
              </Text>
              <Text style={{ textAlign: "center" }}>{`${meta.en} ${found.surah}:${found.ayah}`}</Text>
              <RecitedAyah words={ayahForDisplay(meta.start + found.ayah - 1).split(" ")} style={s.ayah} current={found.word} />
              <Button label={`Open at ${found.surah}:${found.ayah}`} onPress={() => open(found.surah, found.ayah)} />
              <Button label="Read the surah from the start" variant="text" onPress={() => open(found.surah)} />
            </View>
          ) : null}
        </ScrollView>
      ) : null}
    </Sheet>
  );
}
