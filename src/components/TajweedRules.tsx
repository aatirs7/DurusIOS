import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { canPlayWordAudio, playClip, stopAudio } from "@/lib/wordAudio";
import { runs } from "@/quran/mushafPage";
import { EXAMPLE_RECITER, TAJWEED_RULES, exampleClip, type RuleCard } from "@/quran/tajweedRules";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import type { TAJWEED } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  The mushaf's tajweed rules (owner, 17 Dec): a glass pill of rule names, each
  in its colour, that slides sideways; tapping one opens a small sheet that
  explains it, with an example to hear.
*/

type Palette = (typeof TAJWEED)["light" | "dark"];

const useStyles = makeStyles((t) => ({
  names: { height: 44, flexDirection: "row" },
  close: { width: 38, height: 44, alignItems: "center", justifyContent: "center" },
  name: { height: 44, justifyContent: "center", paddingHorizontal: space(1.25) },
  body: { paddingHorizontal: MARGIN, paddingBottom: space(2), gap: space(2) },
  example: { alignItems: "center", gap: space(0.5), borderRadius: 22, backgroundColor: t.colors.paper, paddingVertical: space(1.5), paddingHorizontal: space(2) },
  arabic: { fontFamily: FONTS.mushaf, fontSize: 38, lineHeight: 92, writingDirection: "rtl", textAlign: "center" },
  play: { flexDirection: "row", alignItems: "center", gap: 7, height: 40, borderRadius: RADIUS.pill, paddingHorizontal: space(2), backgroundColor: t.colors.lapisWash },
}));

/* The three dots that turn the colours on. */
export function TajweedDots({ on, palette }: { on: boolean; palette: Palette }) {
  const theme = useTheme();
  const dot = (cx: number, cy: number, c: string, lit: boolean) => <Circle cx={cx} cy={cy} r={3.4} fill={lit ? c : "none"} stroke={lit ? c : theme.colors.inkSoft} strokeWidth={1.5} />;
  const o = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    o.value = withTiming(on ? 1 : 0, { duration: 300 });
  }, [on, o]);
  const shown = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <View style={{ width: 22, height: 22 }}>
      {[false, true].map((lit) => (
        <Animated.View key={String(lit)} style={[{ position: "absolute" }, lit ? shown : null]}>
          <Svg width={22} height={22} viewBox="0 0 24 24">
            {dot(12, 7, palette.o, lit)}
            {dot(6.5, 16, palette.g, lit)}
            {dot(17.5, 16, palette.q, lit)}
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
}

/* How the names come out of the dots and go back in. */
export const UNFOLD_MS = 420;
const CURVE = Easing.bezier(0.32, 0.72, 0, 1);
/* 0 to 1 and back, and whether there is anything to draw (until it has folded in). */
export function useUnfold(open: boolean) {
  const still = useReducedMotion();
  const [drawn, setDrawn] = useState(open);
  if (open && !drawn) setDrawn(true);
  const p = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    const ms = still ? 0 : UNFOLD_MS;
    p.value = withTiming(open ? 1 : 0, { duration: ms, easing: CURVE });
    if (open) return;
    const id = setTimeout(() => setDrawn(false), ms + 30);
    return () => clearTimeout(id);
  }, [open, p, still]);
  return { p, drawn };
}

/*
  On the mushaf, beside the dots (owner, 17 Dec: no flash, it should expand
  leftward and fold back in): the pill's right edge stays by the dots while
  its left edge moves out, pushing the other buttons off the side ahead of it.
*/
export function TajweedUnfold({ open, palette, onRule, onClose, children }: { open: boolean; palette: Palette; onRule: (r: RuleCard) => void; onClose: () => void; children: ReactNode }) {
  const { p, drawn } = useUnfold(open);
  const [w, setW] = useState(0);
  const pushed = useAnimatedStyle(() => ({ transform: [{ translateX: -(w + MARGIN) * p.value }] }));
  const pill = useAnimatedStyle(() => ({ width: w * p.value }));
  return (
    <View style={{ flex: 1, height: 44 }} pointerEvents="box-none" onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View pointerEvents={open ? "none" : "box-none"} style={[{ flex: 1, flexDirection: "row", alignItems: "center", gap: space(1) }, pushed]}>
        {children}
      </Animated.View>
      {drawn ? (
        <Animated.View style={[{ position: "absolute", right: 0, top: 0, height: 44, borderRadius: 22, overflow: "hidden" }, pill]}>
          <Glass interactive style={{ flex: 1, borderRadius: 22, overflow: "hidden" }}>
            <View style={{ position: "absolute", right: 0, top: 0, width: w }}>
              <TajweedNames palette={palette} onRule={onRule} onClose={onClose} />
            </View>
          </Glass>
        </Animated.View>
      ) : null}
    </View>
  );
}

/* The names in a row, after a cross that puts them away. Whoever draws it gives the glass behind. */
export function TajweedNames({ palette, onRule, onClose }: { palette: Palette; onRule: (r: RuleCard) => void; onClose: () => void }) {
  const s = useStyles();
  const theme = useTheme();
  return (
    <View style={s.names}>
      {/* Puts the names away and leaves the colours on. */}
      <Pressable accessibilityRole="button" accessibilityLabel="Close the rule names" onPress={onClose} style={s.close}>
        <Svg width={14} height={14} viewBox="0 0 24 24">
          <Path d="M6 6l12 12M18 6L6 18" stroke={theme.colors.inkSoft} strokeWidth={2} strokeLinecap="round" fill="none" />
        </Svg>
      </Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: space(0.75) }}>
        {TAJWEED_RULES.map((r) => (
          <Pressable
            key={r.name}
            accessibilityRole="button"
            accessibilityLabel={`${r.name}, what it means`}
            onPress={() => {
              haptics.select();
              onRule(r);
            }}
            style={s.name}
          >
            <Text variant="label" maxFontSizeMultiplier={1.2} style={{ color: palette[r.color], fontFamily: FONTS.uiMedium }}>
              {r.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/* `also`: every rule in the word that was tapped, to go between (the mushaf). */
export function TajweedCard({ rule, palette, onClose, also = [], onRule }: { rule: RuleCard | null; palette: Palette; onClose: () => void; also?: RuleCard[]; onRule?: (r: RuleCard) => void }) {
  const s = useStyles();
  const theme = useTheme();
  /* Kept while the sheet slides away, so it leaves with its words on. */
  const last = useRef<RuleCard | null>(null);
  if (rule) last.current = rule;
  const r = last.current;
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  const asked = useRef(0);
  useEffect(() => {
    if (!rule) return;
    setState("idle");
    /* Put away, or another rule: its sound stops, and one still loading never starts. */
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      asked.current++;
      stopAudio();
    };
  }, [rule]);
  const hear = async () => {
    if (!r) return;
    const my = ++asked.current;
    haptics.select();
    setState("loading");
    const clip = await exampleClip(r.example, EXAMPLE_RECITER);
    if (my !== asked.current) return;
    setState(clip && playClip(clip.uri, clip.from, clip.to) ? "idle" : "failed");
  };
  const color = r ? palette[r.color] : theme.colors.ink;
  const head = r ? (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space(1.5), paddingHorizontal: MARGIN, paddingBottom: space(1.5) }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color, fontSize: 20, lineHeight: 28, fontFamily: FONTS.uiMedium }}>{r.name}</Text>
      </View>
      <Text selectable={false} style={{ color, fontFamily: FONTS.quran, fontSize: 22, lineHeight: 44 }}>
        {r.ar}
      </Text>
    </View>
  ) : null;
  return (
    <Sheet visible={!!rule} onClose={onClose} head={head} maxHeight={0.75} accessibilityLabel={r?.name}>
      {r ? (
        <ScrollView showsVerticalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={s.body}>
          {also.length > 1 && onRule ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(0.75) }}>
              {also.map((x) => (
                <Pressable
                  key={x.name}
                  accessibilityRole="button"
                  accessibilityState={{ selected: x === r }}
                  onPress={() => {
                    haptics.select();
                    onRule(x);
                  }}
                  style={{ borderRadius: RADIUS.pill, paddingVertical: 7, paddingHorizontal: space(1.5), backgroundColor: x === r ? theme.colors.lapisWash : undefined }}
                >
                  <Text variant="label" style={{ color: palette[x.color], fontFamily: FONTS.uiMedium }}>
                    {x.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <Text style={{ lineHeight: 25, textAlign: "center" }}>{r.what}</Text>
          {r.letters ? (
            <Text selectable={false} accessibilityLabel={`Letters: ${r.letters}`} style={{ fontFamily: FONTS.quran, fontSize: 22, lineHeight: 42, textAlign: "center", writingDirection: "rtl" }}>
              {r.letters}
            </Text>
          ) : null}
          <View style={s.example}>
            <Text selectable={false} allowFontScaling={false} style={[s.arabic, { color: theme.colors.ink }]}>
              {runs(r.example.text).map((x, i) =>
                x.rule ? (
                  <Text key={i} selectable={false} allowFontScaling={false} style={[s.arabic, { color: palette[x.rule] }]}>
                    {x.text}
                  </Text>
                ) : (
                  x.text
                ),
              )}
            </Text>
            <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
              {r.example.note}
            </Text>
            {canPlayWordAudio() ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Hear the example" onPress={() => void hear()} style={[s.play, { marginTop: space(1) }]}>
                <Svg width={17} height={17} viewBox="0 0 24 24">
                  <Path
                    d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"
                    stroke={theme.colors.lapis}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </Svg>
                <Text variant="label" color="lapis">
                  {state === "loading" ? "Loading" : state === "failed" ? "Needs a connection" : `Hear it, ${r.example.surah}:${r.example.ayah}`}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      ) : null}
    </Sheet>
  );
}
