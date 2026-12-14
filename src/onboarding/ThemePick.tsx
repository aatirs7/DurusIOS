/* eslint-disable no-restricted-syntax -- the three previews are drawings of each look: their sky and flower colours are artwork; the light and dark cards read the real palettes. */
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useEffect } from "react";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { space } from "@/theme/layout";
import { THEMES, withAlpha, type Palette } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";

/*
  Choose your look (owner, 13 Dec): Flower, Light or Dark, each shown as a tiny
  drawing of the Search tab, so a learner enters the app on the look they like.
  Tapping one applies it at once, so the rest of setup is already in it.
  The Flower theme itself is the next build; until then it sits on the light
  palette (prefs.flowerTheme).
*/

export type Look = "flower" | "light" | "dark";

const FLOWER = { top: "#97A3D2", mid: "#C6C2E0", low: "#F1D2C2", ink: "#1E356F", soft: "#56679A", card: "#FBF7EE" } as const;

/* A tiny Search tab: greeting, search bar, three results, tab bar. */
function Mini({ look, w, h }: { look: Look; w: number; h: number }) {
  const pal: Palette = look === "dark" ? THEMES.dark.colors : THEMES.light.colors;
  const ink = look === "flower" ? FLOWER.ink : pal.ink;
  const soft = look === "flower" ? FLOWER.soft : pal.inkFaint;
  const bar = look === "flower" ? withAlpha(FLOWER.card, 0.7) : pal.surface;
  const id = `mini-${look}`;
  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={look === "flower" ? FLOWER.top : pal.paper} />
          <Stop offset="0.6" stopColor={look === "flower" ? FLOWER.mid : pal.paper} />
          <Stop offset="1" stopColor={look === "flower" ? FLOWER.low : pal.paper} />
        </LinearGradient>
        {/* The app's breathing washes (components/Breath.tsx), held mid breath: lapis above, mist below, teal at the side. */}
        {[
          ["lapis", pal.lapis],
          ["mist", pal.inkSoft],
          ["teal", pal.verdigris],
        ].map(([k, c]) => (
          <RadialGradient key={k} id={`${id}-${k}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c} stopOpacity={look === "dark" ? 0.26 : 0.42} />
            <Stop offset="0.6" stopColor={c} stopOpacity={look === "dark" ? 0.09 : 0.15} />
            <Stop offset="1" stopColor={c} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id})`} />
      {look === "flower" ? null : (
        <>
          <Circle cx={w * 0.15} cy={h * 0.02} r={w * 0.85} fill={`url(#${id}-lapis)`} />
          <Circle cx={w * 0.95} cy={h * 0.92} r={w * 0.75} fill={`url(#${id}-mist)`} />
          <Circle cx={-w * 0.05} cy={h * 0.5} r={w * 0.5} fill={`url(#${id}-teal)`} />
        </>
      )}
      {/* greeting */}
      <Rect x={w * 0.22} y={h * 0.08} width={w * 0.56} height={5} rx={2.5} fill={ink} opacity={0.75} />
      <Rect x={w * 0.34} y={h * 0.08 + 9} width={w * 0.32} height={3.5} rx={1.75} fill={soft} opacity={0.7} />
      {/* search bar */}
      <Rect x={w * 0.08} y={h * 0.18} width={w * 0.84} height={h * 0.07} rx={h * 0.035} fill={bar} />
      <Circle cx={w * 0.16} cy={h * 0.215} r={3} stroke={soft} strokeWidth={1.2} fill="none" />
      {/* results */}
      {[0, 1, 2].map((i) => {
        const y = h * (0.33 + i * 0.15);
        return (
          <G key={i}>
            <Rect x={w * 0.1} y={y} width={w * 0.5} height={3.5} rx={1.75} fill={look === "dark" ? pal.lapis : ink} opacity={0.55} />
            <Rect x={w * 0.25} y={y + 9} width={w * 0.65} height={5} rx={2.5} fill={ink} opacity={0.8} />
            <Rect x={w * 0.1} y={y + 20} width={w * 0.3} height={3} rx={1.5} fill={soft} opacity={0.6} />
          </G>
        );
      })}
      {/* flowers along the foot of the Flower look */}
      {look === "flower"
        ? [0.12, 0.3, 0.5, 0.7, 0.88].map((x, i) => (
            <Flower key={x} x={w * x} y={h * (0.86 - (i % 2) * 0.03)} r={w * 0.06} color={["#FBF7EE", "#C9B8EE", "#F4C7D0", "#8B7BD8", "#F5CF7A"][i]} stem={h} />
          ))
        : null}
      {/* tab bar */}
      <Rect x={w * 0.08} y={h * 0.9} width={w * 0.84} height={h * 0.06} rx={h * 0.03} fill={bar} opacity={0.95} />
    </Svg>
  );
}

function Flower({ x, y, r, color, stem }: { x: number; y: number; r: number; color: string; stem: number }) {
  return (
    <>
      <Path d={`M${x} ${y} L${x} ${stem}`} stroke="#5E8B4A" strokeWidth={1} />
      {[0, 72, 144, 216, 288].map((a) => (
        <Ellipse key={a} cx={x} cy={y - r * 0.55} rx={r * 0.42} ry={r * 0.58} fill={color} transform={`rotate(${a} ${x} ${y})`} />
      ))}
      <Circle cx={x} cy={y} r={r * 0.2} fill="#E39A2E" />
    </>
  );
}

/* The icon on the toggle for each look. */
export function LookIcon({ look, color, size = 18 }: { look: Look; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {look === "flower" ? (
        <>
          {[0, 72, 144, 216, 288].map((a) => (
            <Ellipse key={a} cx={12} cy={7.2} rx={3.1} ry={4.4} stroke={color} strokeWidth={1.5} fill="none" transform={`rotate(${a} 12 12)`} />
          ))}
          <Circle cx={12} cy={12} r={1.8} fill={color} />
        </>
      ) : look === "light" ? (
        <>
          <Circle cx={12} cy={12} r={4.5} stroke={color} strokeWidth={1.6} fill="none" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <Path key={a} d="M12 2.5v2.5" stroke={color} strokeWidth={1.6} strokeLinecap="round" transform={`rotate(${a} 12 12)`} />
          ))}
        </>
      ) : (
        <Path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" stroke={color} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
      )}
    </Svg>
  );
}

const MINI_WORDS = [
  { word: "بيت", top: 0.03, left: 0.06, size: 13 },
  { word: "مسجد", top: 0.27, left: 0.6, size: 14 },
  { word: "قلم", top: 0.62, left: 0.08, size: 12 },
  { word: "نجم", top: 0.76, left: 0.64, size: 13 },
];

const LOOKS: { look: Look; label: string; line: string }[] = [
  { look: "flower", label: "Flower", line: "Soft skies and a garden" },
  { look: "light", label: "Light", line: "Calm paper and ink" },
  { look: "dark", label: "Dark", line: "Easy on the eyes at night" },
];

function Card({ look, label, line, on, w, onPress }: { look: Look; label: string; line: string; on: boolean; w: number; onPress: () => void }) {
  const theme = useTheme();
  const h = Math.round(w * 1.9);
  /* The chosen card lifts and grows a little; only the shared value goes into the worklet. */
  const lift = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    lift.value = withTiming(on ? 1 : 0, { duration: 380, easing: Easing.out(Easing.cubic) });
  }, [on, lift]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 0.96 + lift.value * 0.08 }, { translateY: lift.value * -6 }] }));
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${label} look`} onPress={onPress} style={{ alignItems: "center", gap: space(1) }}>
      <Animated.View
        style={[
          st,
          {
            borderRadius: 18,
            padding: 3,
            borderWidth: 2,
            borderColor: on ? theme.colors.lapis : "transparent",
            shadowColor: "#1A2240",
            shadowOpacity: on ? 0.22 : 0.1,
            shadowRadius: on ? 16 : 8,
            shadowOffset: { width: 0, height: 6 },
          },
        ]}
      >
        <View style={{ width: w, height: h, borderRadius: 14, overflow: "hidden", borderWidth: StyleSheet.hairlineWidth, borderColor: withAlpha(theme.colors.ink, 0.15) }}>
          <Mini look={look} w={w} h={h} />
          {/* The faint Arabic words that float behind the app's pages, in lapis. */}
          {look === "flower"
            ? null
            : MINI_WORDS.map((x) => (
                <Text
                  key={x.word}
                  style={{ position: "absolute", top: x.top * h, left: x.left * w, fontFamily: FONTS.arabicRegular, fontSize: x.size, color: (look === "dark" ? THEMES.dark : THEMES.light).colors.lapis, opacity: look === "dark" ? 0.16 : 0.2 }}
                >
                  {x.word}
                </Text>
              ))}
        </View>
      </Animated.View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <LookIcon look={look} color={on ? theme.colors.lapis : theme.colors.inkSoft} size={16} />
        <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 15, color: on ? theme.colors.lapis : theme.colors.ink }}>{label}</Text>
      </View>
      <Text variant="label" color="inkSoft" style={{ textAlign: "center", maxWidth: w + 10, opacity: on ? 1 : 0.7 }}>
        {line}
      </Text>
    </Pressable>
  );
}

export function ThemePick({ value, onPick }: { value: Look; onPick: (l: Look) => void }) {
  const { width } = useWindowDimensions();
  const w = Math.floor((width - 48 - space(1.5) * 2) / 3);
  return (
    <View style={{ flex: 1, justifyContent: "center", gap: space(4) }}>
      <View style={{ alignItems: "center", gap: space(1) }}>
        <Text variant="pageTitle" style={{ fontSize: 34, lineHeight: 40, textAlign: "center" }}>
          Choose your look
        </Text>
        <Text color="inkSoft" style={{ fontSize: 16, lineHeight: 22, textAlign: "center", maxWidth: 320 }}>
          Durus opens in the one you pick.
        </Text>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: space(1.5) }}>
        {LOOKS.map((x) => (
          <Card
            key={x.look}
            {...x}
            w={w}
            on={value === x.look}
            onPress={() => {
              if (value === x.look) return;
              haptics.select();
              onPick(x.look);
            }}
          />
        ))}
      </View>
      <Text color="inkSoft" style={{ fontSize: 14, lineHeight: 20, textAlign: "center", alignSelf: "center", maxWidth: 300 }}>
        You can change it any time with the button at the top of Search, or in Settings.
      </Text>
    </View>
  );
}
