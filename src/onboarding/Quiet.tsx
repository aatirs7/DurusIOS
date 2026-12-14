/* eslint-disable no-restricted-syntax -- painted illustration: flower and petal colours are artwork, not UI tokens; every UI colour still comes from the theme. */
import { useEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";

import { Text } from "@/components/Text";
import { MARGIN, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { BottomRow, Flower, GlassGrid, PAGES, SkyLayer, TopRow, useTour } from "./Garden";
import { STORY } from "./heroes";

/*
  The quiet looks: no demo, only the garden, the words and a few small things
  from each tab. The demo walk-through can come later, after sign up.

  4. Bloom: one large flower opens in the middle of each page, a new colour per
     tab, with three of the tab's things floating under it.
  5. Meadow: the garden grows as you go. Each page plants more flowers from the
     ground up, so by the last page the meadow is full.
  6. Petals: petals drift down the sky past one huge word for the tab, with the
     tab's three things listed like a note.

  Nothing with glass is ever faded (glass does not draw under an animated opacity):
  only text, plain views and drawings fade here; Skip and Next sit still.
*/

/* Three short things each tab does, in the app's own words. */
export const BITS: Record<string, [string, string, string]> = {
  search: ["I feel anxious", "Surah Al-Kahf", "Patience"],
  read: ["Word by word", "Transliteration", "Recite along"],
  progress: ["Your ring", "Every ayah", "Each juz"],
  learn: ["Common words", "Before you forget", "Speed drill"],
  barakah: ["Fajr", "Morning and evening adhkar", "Daily portion"],
};

/* The sky only: the five hours cross-fading, under the glass tiles. */
export function Sky({ at }: { at: SharedValue<number> }) {
  const { width: w, height: h } = useWindowDimensions();
  return (
    <>
      {PAGES.map((x, i) => (
        <SkyLayer key={x.key} p={x} i={i} at={at} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- 4. Bloom ---------- */

export const BLOOMS: Record<string, { petal: string; inner: string; heart: string }> = {
  search: { petal: "#FBF7EE", inner: "#F3E6C8", heart: "#E39A2E" },
  read: { petal: "#F4C7D0", inner: "#F9DDE3", heart: "#C9566E" },
  progress: { petal: "#F5CF7A", inner: "#FBE3A8", heart: "#B9771F" },
  learn: { petal: "#C9B8EE", inner: "#E3D8F7", heart: "#6B57C2" },
  barakah: { petal: "#E4DEFA", inner: "#F7F5FF", heart: "#F1D27A" },
};

/* A large two-ring flower that opens (grows and unturns) when it mounts, then breathes. */
function BigBloom({ size, colors, still }: { size: number; colors: { petal: string; inner: string; heart: string }; still: boolean }) {
  const g = useSharedValue(still ? 1 : 0);
  const b = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    g.value = withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) });
    b.value = withRepeat(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [still, g, b]);
  const style = useAnimatedStyle(() => ({
    opacity: g.value,
    transform: [{ scale: 0.25 + g.value * 0.75 + b.value * 0.025 }, { rotate: `${(1 - g.value) * -70 + b.value * 3}deg` }],
  }));
  const r = size / 2;
  return (
    <Animated.View style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox={`${-r} ${-r} ${size} ${size}`}>
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <Ellipse key={`o${a}`} cx={0} cy={-r * 0.52} rx={r * 0.24} ry={r * 0.44} fill={colors.petal} opacity={0.92} transform={`rotate(${a})`} />
        ))}
        {[22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map((a) => (
          <Ellipse key={`i${a}`} cx={0} cy={-r * 0.32} rx={r * 0.16} ry={r * 0.3} fill={colors.inner} transform={`rotate(${a})`} />
        ))}
        <Circle r={r * 0.15} fill={colors.heart} opacity={0.85} />
        {[0, 40, 80, 120, 160, 200, 240, 280, 320].map((a) => (
          <Circle key={`d${a}`} cx={0} cy={-r * 0.1} r={r * 0.018} fill={colors.inner} transform={`rotate(${a})`} />
        ))}
      </Svg>
    </Animated.View>
  );
}

export function BloomLook({ onDone, top = 0 }: { onDone: () => void; top?: number }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const t = useTour(onDone);
  const p = PAGES[t.page];
  const size = Math.min(w * 0.66, h * 0.32, 280);
  return (
    <GestureDetector gesture={t.swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
        <Sky at={t.at} />
        <GlassGrid w={w} h={h} />
        <View style={{ flex: 1, paddingTop: insets.top + top + space(1.5), paddingBottom: insets.bottom + space(1.5), paddingHorizontal: MARGIN }}>
          <TopRow label={p.label} color={p.soft} ink={p.ink} last={t.last} onSkip={t.finish} />
          <View style={{ flex: 1 }} />
          <View style={{ alignItems: "center" }}>
            <BigBloom key={p.key} size={size} colors={BLOOMS[p.key]} still={t.still} />
          </View>
          <Animated.View key={`t${t.page}`} entering={t.still ? undefined : FadeIn.duration(700).delay(250)} style={{ alignItems: "center", marginTop: space(3), gap: space(1) }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 34, lineHeight: 38, letterSpacing: -0.8, color: p.ink, textAlign: "center" }}>{p.title}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 21, color: p.soft, textAlign: "center", maxWidth: 300 }}>{STORY[t.page].line}</Text>
          </Animated.View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(0.75), marginTop: space(2) }}>
            {BITS[p.key].map((b, i) => (
              <Animated.View
                key={`${p.key}${b}`}
                entering={t.still ? undefined : FadeInDown.duration(500).delay(700 + i * 140).easing(Easing.out(Easing.cubic))}
                style={{
                  paddingHorizontal: space(1.5),
                  height: 32,
                  borderRadius: 16,
                  justifyContent: "center",
                  backgroundColor: withAlpha("#FBF7EE", 0.6),
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: withAlpha("#FBF7EE", 0.95),
                }}
              >
                <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: "#16202E" }}>{b}</Text>
              </Animated.View>
            ))}
          </View>
          <View style={{ flex: 1 }} />
          <BottomRow page={t.page} ink={p.ink} last={t.last} onNext={() => t.go(t.page + 1)} />
        </View>
      </View>
    </GestureDetector>
  );
}

/* ---------- 5. Meadow ---------- */

const MEADOW_COLORS = ["#FBF7EE", "#C9B8EE", "#F4C7D0", "#8B7BD8", "#F5CF7A", "#E3D8F7"];
export const PER_PAGE = 7;

/* A fixed, scattered meadow: the same spots every time. */
export const STEMS = Array.from({ length: PER_PAGE * 5 }, (_, k) => {
  const r1 = ((k * 7919) % 97) / 97;
  const r2 = ((k * 104729) % 89) / 89;
  const r3 = ((k * 1299709) % 83) / 83;
  return { x: 0.04 + ((k * 0.381966) % 1) * 0.92, tall: 0.1 + r1 * 0.3, r: 11 + r2 * 16, rot: r3 * 60 - 30, color: MEADOW_COLORS[k % MEADOW_COLORS.length], bell: k % 3 === 1 };
});

/* One flower on its stem, growing up out of the ground when it mounts. */
export function Stem({ k, w, h, still, short = 1 }: { k: number; w: number; h: number; still: boolean; short?: number }) {
  const s = STEMS[k];
  const stemH = s.tall * h * short;
  const boxW = s.r * 2 + 8;
  const boxH = stemH + s.r + 4;
  const g = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    g.value = withDelay((k % PER_PAGE) * 110, withTiming(1, { duration: 1100, easing: Easing.out(Easing.back(1.2)) }));
  }, [still, g, k]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - g.value) * boxH }] }));
  const cx = boxW / 2;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", bottom: 0, left: s.x * w - cx, width: boxW, height: boxH }, rise]}>
      <Svg width={boxW} height={boxH}>
        <Path d={`M${cx} ${boxH} Q${cx + (k % 2 ? 6 : -6)} ${boxH - stemH / 2} ${cx} ${s.r + 2}`} stroke="#5E8B4A" strokeWidth={2} fill="none" opacity={0.85} />
        {s.bell ? (
          <G transform={`translate(${cx} ${s.r + 2}) rotate(${s.rot})`}>
            {[0, 72, 144, 216, 288].map((a) => (
              <Ellipse key={a} cx={0} cy={-s.r * 0.5} rx={s.r * 0.46} ry={s.r * 0.56} fill={s.color} opacity={0.9} transform={`rotate(${a})`} />
            ))}
            <Circle r={s.r * 0.2} fill="#5E4FB3" />
          </G>
        ) : (
          <Flower x={cx} y={s.r + 2} r={s.r} rot={s.rot} petal={s.color} edge={s.color} />
        )}
      </Svg>
    </Animated.View>
  );
}

export function MeadowLook({ onDone, top = 0 }: { onDone: () => void; top?: number }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const t = useTour(onDone);
  const p = PAGES[t.page];
  const sway = useSharedValue(0);
  useEffect(() => {
    if (t.still) return;
    sway.value = withRepeat(withTiming(1, { duration: 5000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [t.still, sway]);
  const swayStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (sway.value - 0.5) * 6 }, { rotate: `${(sway.value - 0.5) * 0.8}deg` }] }));
  const shown = (t.page + 1) * PER_PAGE;
  return (
    <GestureDetector gesture={t.swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
        <Sky at={t.at} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, swayStyle]}>
          {STEMS.slice(0, shown).map((_, k) => (
            <Stem key={k} k={k} w={w} h={h} still={t.still} />
          ))}
        </Animated.View>
        <GlassGrid w={w} h={h} />
        <View style={{ flex: 1, paddingTop: insets.top + top + space(1.5), paddingBottom: insets.bottom + space(1.5), paddingHorizontal: MARGIN }}>
          <TopRow label={`0${t.page + 1} / 0${PAGES.length}`} color={p.soft} ink={p.ink} last={t.last} onSkip={t.finish} />
          <Animated.View key={t.page} entering={t.still ? undefined : FadeIn.duration(700)} style={{ marginTop: space(3), gap: space(1.25) }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 11, letterSpacing: 2, color: p.soft }}>{p.label.toUpperCase()}</Text>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 46, lineHeight: 50, letterSpacing: -1.2, color: p.ink }}>{p.title}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 16, lineHeight: 23, color: p.soft, maxWidth: 300 }}>{STORY[t.page].line}</Text>
          </Animated.View>
          <View style={{ flex: 1 }} />
          <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: p.ink, opacity: 0.75, marginBottom: space(1.5) }}>
            {t.last ? "Every ayah you keep, another flower." : "Your garden grows as you go."}
          </Text>
          <BottomRow page={t.page} ink={p.ink} last={t.last} onNext={() => t.go(t.page + 1)} />
        </View>
      </View>
    </GestureDetector>
  );
}

/* ---------- 6. Petals ---------- */

const PETALS = Array.from({ length: 16 }, (_, k) => ({
  x: ((k * 0.618034) % 1) * 1.1 - 0.05,
  ms: 9000 + ((k * 3779) % 7000),
  delay: (k * 1373) % 9000,
  spin: k % 2 ? 1 : -1,
  size: 9 + ((k * 31) % 9),
  color: ["#FBF7EE", "#F4C7D0", "#E3D8F7", "#F9DDE3"][k % 4],
}));

/* One petal drifting down the whole screen, swinging side to side as it falls. */
function Petal({ k, w, h }: { k: number; w: number; h: number }) {
  const d = PETALS[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const fall = h + 80;
  const spin = d.spin;
  const style = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.9 : 0,
    transform: [
      { translateX: x0 + Math.sin(v.value * 12.566 + x0) * 22 },
      { translateY: -40 + v.value * fall },
      { rotate: `${v.value * 540 * spin}deg` },
    ],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, style]}>
      <Svg width={d.size * 2} height={d.size * 2}>
        <Ellipse cx={d.size} cy={d.size} rx={d.size * 0.55} ry={d.size} fill={d.color} />
      </Svg>
    </Animated.View>
  );
}

/* A tiny five petal flower used as a bullet. */
function Bud({ color }: { color: string }) {
  return (
    <Svg width={14} height={14} viewBox="-7 -7 14 14">
      {[0, 72, 144, 216, 288].map((a) => (
        <Ellipse key={a} cx={0} cy={-3.4} rx={2.4} ry={3.4} fill={color} transform={`rotate(${a})`} />
      ))}
      <Circle r={1.6} fill="#E39A2E" />
    </Svg>
  );
}

export function PetalsLook({ onDone, top = 0 }: { onDone: () => void; top?: number }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const t = useTour(onDone);
  const p = PAGES[t.page];
  return (
    <GestureDetector gesture={t.swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
        <Sky at={t.at} />
        {t.still ? null : PETALS.map((_, k) => <Petal key={k} k={k} w={w} h={h} />)}
        <GlassGrid w={w} h={h} />
        <View style={{ flex: 1, paddingTop: insets.top + top + space(1.5), paddingBottom: insets.bottom + space(1.5), paddingHorizontal: MARGIN }}>
          <TopRow label={p.label} color={p.soft} ink={p.ink} last={t.last} onSkip={t.finish} />
          <Animated.View key={`w${t.page}`} entering={t.still ? undefined : FadeIn.duration(900)} style={{ marginTop: space(4) }}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ fontFamily: FONTS.uiMedium, fontSize: 150, lineHeight: 160, letterSpacing: -4, color: p.ink, opacity: 0.16 }}
            >
              {p.label.toLowerCase()}
            </Text>
          </Animated.View>
          <Animated.View key={`c${t.page}`} entering={t.still ? undefined : FadeInDown.duration(600).delay(200).easing(Easing.out(Easing.cubic))} style={{ marginTop: -space(3), gap: space(1.25) }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 34, lineHeight: 38, letterSpacing: -0.8, color: p.ink }}>{p.title}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 21, color: p.soft, maxWidth: 310 }}>{STORY[t.page].line}</Text>
          </Animated.View>
          <View style={{ marginTop: space(3), gap: space(1.5) }}>
            {BITS[p.key].map((b, i) => (
              <Animated.View
                key={`${p.key}${b}`}
                entering={t.still ? undefined : FadeInDown.duration(500).delay(600 + i * 160).easing(Easing.out(Easing.cubic))}
                style={{ flexDirection: "row", alignItems: "center", gap: space(1) }}
              >
                <Bud color={withAlpha("#FBF7EE", 0.95)} />
                <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 17, color: p.ink }}>{b}</Text>
              </Animated.View>
            ))}
          </View>
          <View style={{ flex: 1 }} />
          <BottomRow page={t.page} ink={p.ink} last={t.last} onNext={() => t.go(t.page + 1)} />
        </View>
      </View>
    </GestureDetector>
  );
}
