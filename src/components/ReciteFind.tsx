import { useEffect, useRef, useState } from "react";
import { Platform, Modal, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Backdrop } from "@/components/Backdrop";
import { Glass } from "@/components/Glass";
import { RecitedAyah } from "@/components/RecitedAyah";
import { ReciteModel } from "@/components/ReciteModel";
import { Text } from "@/components/Text";
import { VoiceOrb } from "@/components/VoiceOrb";
import { canSpeak } from "@/recite/native";
import { useDescribe } from "@/recite/useDescribe";
import { useRecite } from "@/recite/useRecite";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { MARGIN, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Recite to find: recite any ayah and Durus finds it, the word you are on
  lighting up as you go, then opens the reader there. Everything is heard on
  the phone.

  The page behind blurs away and only the listener is left (owner, 28 Dec: the
  sheet it was before stood empty and did not say what was going on): an orb
  that moves with the voice, what to do in words under it, and what was found.
  It starts listening as it opens, since tapping the waveform already said
  "listen"; a tap on the orb stops it and starts it again.

  Two words at the top choose what is said (owner, 31 Dec): Recite, or
  Describe, which takes what an ayah is about, in English, and opens Search
  with it. One at a time, since only one of them can have the microphone.
*/

const useStyles = makeStyles((t) => ({
  close: { position: "absolute", right: MARGIN },
  cross: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  body: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: MARGIN, gap: space(4) },
  modes: { flexDirection: "row", borderRadius: 22, padding: 4, overflow: "hidden" },
  mode: { minHeight: 36, minWidth: 104, paddingHorizontal: space(2), borderRadius: 18, alignItems: "center", justifyContent: "center" },
  modeOn: { backgroundColor: t.colors.lapisWash },
  words: { alignItems: "center", alignSelf: "stretch", gap: space(1) },
  /* What was found sits on a faint wash of the page, no edge and no glass, so it hardly reads as a box; one small button and a line of words under it (owner, 28 Dec). */
  found: { alignSelf: "stretch", alignItems: "center", gap: space(1) },
  card: { alignSelf: "stretch", borderRadius: 32, paddingVertical: space(2.5), paddingHorizontal: space(2.5), gap: space(1), backgroundColor: withAlpha(t.colors.surface, 0.24) },
  open: { minHeight: 44, marginTop: space(1), paddingHorizontal: space(3), borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapis },
  start: { minHeight: 44, paddingHorizontal: space(2), alignItems: "center", justifyContent: "center" },
  /* The whole row on Android: as narrow as its words, it cuts the last one off. */
  ayah: { alignSelf: Platform.OS === "android" ? "stretch" : undefined, fontFamily: FONTS.quran, fontSize: 30, lineHeight: 62, color: t.colors.ink, textAlign: "center", writingDirection: "rtl" },
}));

type Mode = "recite" | "describe";
const MODES: [Mode, string][] = [
  ["recite", "Recite"],
  ["describe", "Describe"],
];

export function ReciteFind({ visible, onClose, onOpen, onDescribe }: { visible: boolean; onClose: () => void; onOpen: (surah: number, ayah?: number) => void; /* What was said the ayah is about, to search for. */ onDescribe: (text: string) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const r = useRecite(null);
  const ready = r.model.kind === "ready";
  const on = r.phase === "listening" || r.phase === "starting";
  const found = r.word && (r.tracker === "locked" || r.tracker === "ambiguous") ? r.word : null;
  const meta = found ? SURAHS[found.surah - 1] : null;
  const { start, stop } = r;
  const [mode, setMode] = useState<Mode>("recite");
  const describing = mode === "describe";
  const d = useDescribe(onDescribe);
  const { start: hear, cancel } = d;
  /* The reciting listener letting go of the microphone. */
  const freeing = useRef<Promise<unknown>>(Promise.resolve());

  /* Opening listens at once (and again once a first download finishes); closing always lets go of the microphone. */
  useEffect(() => {
    if (visible && ready && !describing) void start();
    if (!visible || describing) freeing.current = stop();
  }, [visible, ready, describing, start, stop]);
  useEffect(() => {
    if (visible && describing) void hear(freeing.current);
    else cancel();
  }, [visible, describing, hear, cancel]);
  /* It opens on Recite every time. */
  useEffect(() => {
    if (!visible) setMode("recite");
  }, [visible]);

  const close = () => {
    cancel();
    void stop();
    onClose();
  };
  const open = (surah: number, ayah?: number) => {
    void stop();
    onOpen(surah, ayah);
  };

  const bad = describing ? d.error !== null : r.phase === "denied" || r.phase === "error";
  /* What to do, or what is going on, and a line of help under it. */
  const [line, help]: [string, string | null] = describing
    ? d.error === "permission"
      ? ["Allow the microphone and speech recognition for Durus in Settings.", null]
      : d.error
        ? ["Listening did not start.", "Tap the orb to try again."]
        : d.text
          ? [d.text, null]
          : d.on
            ? ["Say what the ayah is about", "In English, in your own words. Like “be patient when life is hard”."]
            : ["Tap the orb and say what the ayah is about", "In English, in your own words."]
    : r.phase === "denied"
      ? ["Allow the microphone for Durus in Settings to recite.", null]
      : r.phase === "error"
        ? [r.error ?? "Listening did not start.", "Tap the orb to try again."]
        : !on
          ? ["Tap the orb and recite any ayah", "From anywhere in the Quran. Durus tells you which one it is."]
          : r.tracker === "locked"
            ? ["Found it. Keep going, or open it.", null]
            : r.tracker === "ambiguous"
              ? ["Narrowing it down. Keep reciting.", "Some ayahs open with the same words, so it may take a few more."]
              : ["Listening. Recite any ayah.", "From anywhere in the Quran. After a few words Durus finds which ayah it is."];

  if (!visible) return null;
  const orb = Math.round(Math.min(width * 0.56, height * 0.27) * (found && !describing ? 0.6 : 1));
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Backdrop onPress={close} dark={theme.dark}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[s.body, { paddingTop: insets.top + space(7), paddingBottom: insets.bottom + space(3) }]}>
          {canSpeak() ? (
            <Glass style={s.modes}>
              {MODES.map(([k, label]) => (
                <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: mode === k }} onPress={() => setMode(k)} style={[s.mode, mode === k && s.modeOn]}>
                  <Text color={mode === k ? "lapis" : "inkSoft"} style={{ fontFamily: FONTS.uiMedium, textAlign: "center" }}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </Glass>
          ) : (
            <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
              Recite to find
            </Text>
          )}
          {describing ? (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel={d.on ? "Stop listening" : "Start listening"} onPress={() => (d.on ? d.finish() : void hear())}>
                <VoiceOrb level={d.level} on={d.on} size={orb} />
              </Pressable>
              <View style={s.words} accessibilityLiveRegion="polite">
                <Text color={bad ? "clay" : "ink"} style={{ fontFamily: FONTS.uiMedium, fontSize: 24, lineHeight: 31, textAlign: "center" }}>
                  {line}
                </Text>
                {help ? (
                  <Text color="inkSoft" style={{ textAlign: "center", maxWidth: 320 }}>
                    {help}
                  </Text>
                ) : null}
              </View>
              {d.text ? (
                <Pressable accessibilityRole="button" onPress={() => onDescribe(d.text)} style={({ pressed }) => [s.open, pressed && { opacity: 0.8 }]}>
                  <Text color="paper" style={{ fontFamily: FONTS.uiMedium }}>Search</Text>
                </Pressable>
              ) : null}
            </>
          ) : !ready ? (
            <ReciteModel />
          ) : (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel={on ? "Stop listening" : "Start listening"} onPress={on ? () => void stop() : () => void start()}>
                <VoiceOrb level={r.level} on={on} size={orb} />
              </Pressable>
              <View style={s.words} accessibilityLiveRegion="polite">
                <Text color={bad ? "clay" : "ink"} style={{ fontFamily: FONTS.uiMedium, fontSize: 24, lineHeight: 31, textAlign: "center" }}>
                  {line}
                </Text>
                {help ? (
                  <Text color="inkSoft" style={{ textAlign: "center", maxWidth: 320 }}>
                    {help}
                  </Text>
                ) : null}
              </View>
              {found && meta ? (
                /* Taps inside the card must not close it. */
                <Pressable accessible={false} onPress={() => {}} style={s.found}>
                  <View style={s.card}>
                    <RecitedAyah words={ayahForDisplay(meta.start + found.ayah - 1).split(" ")} style={s.ayah} current={found.word} />
                    <Text style={{ fontFamily: FONTS.uiMedium, textAlign: "center" }}>{`${meta.en} ${found.surah}:${found.ayah}`}</Text>
                    <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                      {meta.meaning}
                    </Text>
                  </View>
                  <Pressable accessibilityRole="button" onPress={() => open(found.surah, found.ayah)} style={({ pressed }) => [s.open, pressed && { opacity: 0.8 }]}>
                    <Text color="paper" style={{ fontFamily: FONTS.uiMedium }}>{`Open at ${found.surah}:${found.ayah}`}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => open(found.surah)} style={({ pressed }) => [s.start, pressed && { opacity: 0.6 }]}>
                    <Text variant="label" color="ink">
                      Read the surah from the start
                    </Text>
                  </Pressable>
                </Pressable>
              ) : (
                <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                  Heard on your phone only. Nothing is uploaded.
                </Text>
              )}
            </>
          )}
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={8} style={[s.close, { top: insets.top + space(1) }]}>
          <Glass interactive style={s.cross}>
            <Svg width={16} height={16} viewBox="0 0 24 24">
              <Path d="M6 6l12 12M18 6L6 18" stroke={theme.colors.ink} strokeWidth={1.8} strokeLinecap="round" fill="none" />
            </Svg>
          </Glass>
        </Pressable>
      </Backdrop>
    </Modal>
  );
}
