import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";

import { Backdrop } from "@/components/Backdrop";
import { Glass } from "@/components/Glass";
import { ReciteModel } from "@/components/ReciteModel";
import { Text } from "@/components/Text";
import { VoiceOrb } from "@/components/VoiceOrb";
import { stayAwake } from "@/lib/awake";
import { haptics } from "@/lib/haptics";
import { PHRASES } from "@/recite/dhikr";
import { useModelState } from "@/recite/model";
import { useTally } from "@/recite/useTally";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { THEMES } from "@/theme/tokens";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Listen to count (owner, 31 Dec): say dhikr aloud, hands free, and Durus
  counts it. Any of the common phrases counts, whichever tile it was opened
  from. The count is kept here and handed over once, on the way out, however
  that happens; a wrong one is put right with − and +.
*/
const LINES = PHRASES.map((p) => ({ id: p.id, sounds: p.sounds }));
const NAME: Record<string, string> = Object.fromEntries(PHRASES.map((p) => [p.id, p.name]));

const useStyles = makeStyles((t) => ({
  body: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: MARGIN, gap: space(3) },
  orb: { alignItems: "center", justifyContent: "center" },
  over: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  words: { alignItems: "center", alignSelf: "stretch", gap: space(0.75) },
  row: { flexDirection: "row", alignItems: "center", gap: space(2) },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  done: { minHeight: 48, minWidth: 132, paddingHorizontal: space(3), borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapis },
}));

export function DhikrListen({ visible, title, before, onDone }: { visible: boolean; title: string; /* Already counted today. */ before: number; onDone: (added: number) => void }) {
  if (!visible) return null;
  return <Listening title={title} before={before} onDone={onDone} />;
}

function Listening({ title, before, onDone }: { title: string; before: number; onDone: (added: number) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const ready = useModelState().kind === "ready";
  const [n, setN] = useState(0);
  const [heard, setHeard] = useState<Record<string, number>>({});
  /* The number to hand over, whatever has been drawn. */
  const now = useRef(0);
  const add = (by: number) => {
    now.current = Math.max(-before, now.current + by);
    setN(now.current);
  };
  const { phase, error, level, start, stop } = useTally((id) => {
    add(1);
    setHeard((h) => ({ ...h, [id]: (h[id] ?? 0) + 1 }));
    haptics.select();
  });
  const on = phase === "on" || phase === "starting";
  useEffect(() => {
    if (ready) void start(LINES);
  }, [ready, start]);
  useEffect(() => (on ? stayAwake("dhikr") : undefined), [on]);

  /* Handed over once: by Done, by closing, or by this going away some other way. */
  const give = useRef(onDone);
  give.current = onDone;
  const given = useRef(false);
  const finish = async () => {
    if (given.current) return;
    /* The last one said may still be on its way. */
    await stop();
    if (given.current) return;
    given.current = true;
    give.current(now.current);
  };
  useEffect(
    () => () => {
      if (given.current || now.current === 0) return;
      given.current = true;
      give.current(now.current);
    },
    [],
  );

  const total = before + n;
  const kinds = Object.entries(heard).sort((a, b) => b[1] - a[1]);
  const line =
    phase === "denied"
      ? "Allow the microphone for Durus in Settings to count aloud."
      : phase === "error"
        ? `${error ?? "Listening stopped."} Your count is safe. Tap the circle to carry on.`
        : !on
          ? "Paused. Tap the circle to carry on."
          : kinds.length === 0
            ? "Say your dhikr out loud."
            : kinds.length === 1
              ? NAME[kinds[0][0]]
              : kinds.map(([id, k]) => `${NAME[id]} ${k}`).join(", ");
  const orb = Math.round(Math.min(width * 0.62, height * 0.32));
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => void finish()} statusBarTranslucent>
      <Backdrop onPress={() => undefined} dark={theme.dark}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[s.body, { paddingTop: insets.top + space(6), paddingBottom: insets.bottom + space(3) }]}>
          <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
            {title}
          </Text>
          {!ready ? (
            <ReciteModel />
          ) : (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel={on ? "Pause listening" : "Start listening"} onPress={() => void (on ? stop() : start(LINES))} style={s.orb}>
                <VoiceOrb level={level} on={on} size={orb} />
                {/* The orb's own deep blue behind the number: its water has pale crests, and white was lost on them. */}
                <View pointerEvents="none" style={s.over}>
                  <Svg width={orb} height={orb} viewBox="0 0 100 100">
                    <Defs>
                      <RadialGradient id="count-shade" cx="50%" cy="50%" r="50%">
                        <Stop offset="0.35" stopColor={THEMES.light.colors.lapis} stopOpacity={0.72} />
                        <Stop offset="1" stopColor={THEMES.light.colors.lapis} stopOpacity={0} />
                      </RadialGradient>
                    </Defs>
                    <Circle cx={50} cy={50} r={46} fill="url(#count-shade)" />
                  </Svg>
                </View>
                <View pointerEvents="none" style={s.over}>
                  <Text allowFontScaling={false} accessibilityLabel={`${total} counted today`} accessibilityLiveRegion="polite" style={{ fontFamily: FONTS.uiMedium, fontSize: total > 999 ? 56 : 76, lineHeight: 88, color: "white", textAlign: "center", fontVariant: ["tabular-nums"] }}>
                    {String(total)}
                  </Text>
                </View>
              </Pressable>
              <View style={s.words}>
                <Text color={phase === "denied" || phase === "error" ? "clay" : "ink"} style={{ fontFamily: FONTS.uiMedium, fontSize: 21, lineHeight: 28, textAlign: "center" }}>
                  {line}
                </Text>
                <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                  Heard on your phone only. Nothing is recorded.
                </Text>
              </View>
            </>
          )}
          <View style={s.row}>
            {ready ? <Round label="Take one away" d="M6 12h12" disabled={total === 0} onPress={() => add(-1)} /> : null}
            <Pressable accessibilityRole="button" onPress={() => void finish()} style={({ pressed }) => [s.done, pressed && { opacity: 0.8 }]}>
              <Text color="paper" style={{ fontFamily: FONTS.uiMedium }}>
                {ready ? "Done" : "Close"}
              </Text>
            </Pressable>
            {ready ? <Round label="Add one" d="M6 12h12M12 6v12" onPress={() => add(1)} /> : null}
          </View>
        </ScrollView>
      </Backdrop>
    </Modal>
  );
}

function Round({ label, d, disabled, onPress }: { label: string; d: string; disabled?: boolean; onPress: () => void }) {
  const s = useStyles();
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={6} style={{ opacity: disabled ? 0.35 : 1 }}>
      <Glass interactive style={s.round}>
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d={d} stroke={theme.colors.ink} strokeWidth={2} strokeLinecap="round" fill="none" />
        </Svg>
      </Glass>
    </Pressable>
  );
}

/* A small microphone, wherever counting aloud can be started. */
export function MicMark({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 3.5a3 3 0 013 3v5a3 3 0 01-6 0v-5a3 3 0 013-3zM5.8 11.2a6.2 6.2 0 0012.4 0M12 17.4v3.1" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
