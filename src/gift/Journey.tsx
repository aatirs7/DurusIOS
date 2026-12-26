import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { Easing, runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { Arabic } from "@/components/Arabic";
import { haptics } from "@/lib/haptics";
import { ayahForDisplay } from "@/quran/text";
import { SURAHS } from "@/quran/tanzil";
import { SCENES } from "@/scenes";
import { Guard } from "@/scenes/Guard";
import { SceneGround } from "@/scenes/SceneGround";
import type { Gift, GiftPlace } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { SCENE_ART, THEMES } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { Arrive, Pill } from "./parts";

/*
  The heart of her welcome (owner, 25 Dec): a night sky where each place that
  is part of her is a star. She touches any of them, in whatever order she
  likes (there is no order, and nothing says there is one), and it opens from
  the star into that whole place. When every star has been opened they join
  up, and her name is written in light among them, with an ayah.

  Which places, and every word about them, come from the server with the gift
  (state/extras). Nothing about her is written here.
*/
const NIGHT = THEMES.desert.colors;
const STAR = SCENE_ART.moonlit.star;
const OPEN_MS = 1150;

/* Where the stars sit, as parts of the screen: scattered, so they do not read as a list. */
const SPOTS = [
  { x: 0.25, y: 0.34 },
  { x: 0.75, y: 0.29 },
  { x: 0.68, y: 0.53 },
  { x: 0.22, y: 0.57 },
  { x: 0.5, y: 0.43 },
  { x: 0.5, y: 0.65 },
] as const;
export const MOST_PLACES = SPOTS.length;

/* Her name, written in light from right to left. */
export function NameInLight({ name, size, at, still }: { name: string; size: number; at: number; still: boolean }) {
  const { width } = useWindowDimensions();
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    v.value = still ? 1 : withDelay(at, withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.cubic) }));
  }, [at, still, v]);
  const wipe = useAnimatedStyle(() => ({ width: width * v.value }));
  const edge = useAnimatedStyle(() => ({ opacity: Math.sin(v.value * 3.1416), transform: [{ translateX: width * (1 - v.value) - 20 }] }));
  return (
    <View style={{ width, height: size * 1.8 }}>
      <Animated.View style={[{ position: "absolute", right: 0, top: 0, bottom: 0, overflow: "hidden" }, wipe]}>
        <View style={{ position: "absolute", right: 0, width, height: size * 1.8 }}>
          <Arabic allowFontScaling={false} numberOfLines={1} style={{ fontSize: size, lineHeight: size * 1.8, color: STAR, textAlign: "center" }}>
            {name}
          </Arabic>
        </View>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: size * 0.7 }, edge]}>
        <Glint size={40} />
      </Animated.View>
    </View>
  );
}

function Glint({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Circle cx={20} cy={20} r={18} fill={SCENE_ART.moonlit.halo} opacity={0.12} />
      <Circle cx={20} cy={20} r={9} fill={SCENE_ART.moonlit.halo} opacity={0.22} />
      <Path d="M20 2Q21.6 18.4 38 20Q21.6 21.6 20 38Q18.4 21.6 2 20Q18.4 18.4 20 2Z" fill={STAR} />
    </Svg>
  );
}

function Star({ k, place, seen, still, x, y, onPress }: { k: number; place: GiftPlace; seen: boolean; still: boolean; x: number; y: number; onPress: () => void }) {
  /* A slow breath of light, each star on its own time; one already opened stays bright. */
  const v = useSharedValue(1);
  useEffect(() => {
    v.value = still || seen ? withTiming(1, { duration: still ? 0 : 500 }) : withDelay(k * 420, withRepeat(withTiming(0.5, { duration: 1900, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [k, still, seen, v]);
  const st = useAnimatedStyle(() => ({ opacity: v.value }));
  const size = seen ? 46 : 38;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={place.label} onPress={onPress} style={{ position: "absolute", left: x - 65, top: y - 30, width: 130, alignItems: "center" }}>
      <View style={{ height: 60, justifyContent: "center" }}>
        <Animated.View style={st}>
          <Glint size={size} />
        </Animated.View>
      </View>
      <Text maxFontSizeMultiplier={1.2} style={[s.star, { color: seen ? NIGHT.ink : NIGHT.inkSoft }]}>
        {place.label}
      </Text>
    </Pressable>
  );
}

const ALine = Animated.createAnimatedComponent(Line);

/* One line of the constellation, drawn from star to star. */
function Join({ a, b, k, still }: { a: { x: number; y: number }; b: { x: number; y: number }; k: number; still: boolean }) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    v.value = still ? 1 : withDelay(300 + k * 420, withTiming(1, { duration: 700, easing: Easing.inOut(Easing.cubic) }));
  }, [k, still, v]);
  const p = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - v.value) }));
  return <ALine x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={STAR} strokeOpacity={0.45} strokeWidth={1.2} strokeDasharray={`${len} ${len}`} animatedProps={p} />;
}

/* One place, opening out of its star until it fills the screen, and closing back into it. */
function Place({ place, from, still, onBack }: { place: GiftPlace; from: { x: number; y: number }; still: boolean; onBack: () => void }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const c = THEMES[place.look].colors;
  const scene = SCENES[place.look];
  const full = Math.hypot(Math.max(from.x, w - from.x), Math.max(from.y, h - from.y)) + 8;
  const { x, y } = from;
  const v = useSharedValue(still ? 1 : 0);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (!still) v.value = withTiming(1, { duration: OPEN_MS, easing: Easing.inOut(Easing.cubic) });
  }, [still, v]);
  const back = () => {
    if (closing) return;
    if (still) return onBack();
    setClosing(true);
    v.value = withTiming(0, { duration: 700, easing: Easing.inOut(Easing.cubic) }, (done) => {
      if (done) runOnJS(onBack)();
    });
  };
  /* A round window onto the place: the window grows, the place behind it keeps still. */
  const hole = useAnimatedStyle(() => {
    const r = full * v.value;
    return { left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r };
  });
  const inner = useAnimatedStyle(() => {
    const r = full * v.value;
    return { left: r - x, top: r - y };
  });
  return (
    <Animated.View testID={`gift-place-${place.look}`} style={[{ position: "absolute", overflow: "hidden" }, hole]}>
      <Animated.View style={[{ position: "absolute", width: w, height: h }, inner]}>
        <SceneGround look={place.look} dark={THEMES[place.look].dark} calm />
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Guard what={`gift ${place.look}`} color={c.ink}>
            {/* The look's full moment: the lights come on, petals fall, and it rests. */}
            <scene.Celebrate w={w} h={h} still={still} />
            {still ? null : <scene.Drift w={w} h={h} />}
          </Guard>
        </View>
        <Pressable accessibilityLabel="Back to the stars" onPress={back} style={{ flex: 1, paddingTop: insets.top + space(9), paddingHorizontal: MARGIN, paddingBottom: insets.bottom + space(3) }}>
          <View style={{ flex: 1, alignItems: "center", gap: space(1.5) }}>
            <Arrive at={700} ms={1000} still={still}>
              <Text maxFontSizeMultiplier={1.2} style={[s.place, { color: c.ink }]}>
                {place.label}
              </Text>
            </Arrive>
            <Arrive at={1500} ms={1100} still={still}>
              <Text maxFontSizeMultiplier={1.2} style={[s.line, { color: c.ink }]}>
                {place.line}
              </Text>
            </Arrive>
          </View>
          <Arrive at={2600} still={still}>
            <Pill label="Back to the stars" c={c} onPress={back} />
          </Arrive>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

function arabicOf(ref: string): string | null {
  const [sn, an] = ref.split(":").map(Number);
  const x = SURAHS[sn - 1];
  try {
    return x && an >= 1 && an <= x.ayahs ? ayahForDisplay(x.start + an - 1) : null;
  } catch {
    return null;
  }
}

export function Stars({ gift, still, onNext }: { gift: Gift; still: boolean; onNext: () => void }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const places = gift.places ?? [];
  const [seen, setSeen] = useState<number[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [joined, setJoined] = useState(false);
  const all = seen.length === places.length;
  const at = places.map((_, k) => ({ x: SPOTS[k].x * w, y: SPOTS[k].y * h }));
  /* Round the sky by angle, so the lines make one open shape and never cross. */
  const cx = at.reduce((n, p) => n + p.x, 0) / Math.max(1, at.length);
  const cy = at.reduce((n, p) => n + p.y, 0) / Math.max(1, at.length);
  const ring = [...at].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  useEffect(() => {
    if (!all || open !== null || joined) return;
    const id = setTimeout(() => setJoined(true), still ? 0 : 300 + places.length * 420 + 900);
    return () => clearTimeout(id);
  }, [all, open, joined, still, places.length]);
  const end = gift.ending;
  const arabic = end?.ayah ? arabicOf(end.ayah) : null;
  return (
    <View testID="gift-stars" style={{ flex: 1 }}>
      {joined ? (
        <View style={{ flex: 1, paddingTop: insets.top + space(4), paddingBottom: insets.bottom + space(3) }}>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space(1.5) }}>
            {gift.nameArabic ? <NameInLight name={gift.nameArabic} size={96} at={200} still={still} /> : null}
            {end ? (
              <Arrive at={2400} ms={1200} still={still} style={{ paddingHorizontal: MARGIN + space(1), gap: space(1.5) }}>
                {arabic ? (
                  <Text maxFontSizeMultiplier={1.1} selectable={false} style={[s.arabic, { color: NIGHT.ink }]}>
                    {arabic}
                  </Text>
                ) : null}
                <Text maxFontSizeMultiplier={1.2} style={[s.line, { color: NIGHT.ink, alignSelf: "center" }]}>
                  {end.text}
                </Text>
                {end.ref ? (
                  <Text maxFontSizeMultiplier={1.2} style={[s.star, { color: NIGHT.inkSoft }]}>
                    {end.ref}
                  </Text>
                ) : null}
              </Arrive>
            ) : null}
          </View>
          <Arrive at={3800} still={still}>
            <Pill label="Continue" c={NIGHT} onPress={onNext} />
          </Arrive>
        </View>
      ) : (
        <>
          <View pointerEvents="none" style={{ paddingTop: insets.top + space(5), paddingHorizontal: MARGIN, alignItems: "center" }}>
            <Arrive at={300} still={still} style={{ gap: space(1) }}>
              <Text maxFontSizeMultiplier={1.2} style={[s.title, { color: NIGHT.ink }]}>
                Some places stay with you
              </Text>
              <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: NIGHT.inkSoft }]}>
                Touch a star. Any one you like.
              </Text>
            </Arrive>
          </View>
          {all && open === null ? (
            <Svg width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill}>
              {ring.map((a, k) => (ring.length < 2 || (ring.length === 2 && k === 1) ? null : <Join key={k} a={a} b={ring[(k + 1) % ring.length]} k={k} still={still} />))}
            </Svg>
          ) : null}
          {places.map((p, k) => (
            <Star
              key={p.look}
              k={k}
              place={p}
              seen={seen.includes(k)}
              still={still}
              x={at[k].x}
              y={at[k].y}
              onPress={() => {
                haptics.select();
                setOpen(k);
              }}
            />
          ))}
          {/* Never stuck here: the way on is always there, quietly. */}
          {!all ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Skip" hitSlop={12} onPress={onNext} style={{ position: "absolute", bottom: insets.bottom + space(3), alignSelf: "center" }}>
              <Text maxFontSizeMultiplier={1.2} style={[s.star, { color: NIGHT.inkSoft }]}>
                Skip
              </Text>
            </Pressable>
          ) : null}
        </>
      )}
      {open !== null ? (
        <Place
          key={places[open].look}
          place={places[open]}
          from={at[open]}
          still={still}
          onBack={() => {
            setSeen((x) => (x.includes(open) ? x : [...x, open]));
            setOpen(null);
          }}
        />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: FONTS.uiMedium, fontSize: 26, lineHeight: 32, textAlign: "center" },
  soft: { fontFamily: FONTS.uiRegular, fontSize: 16, lineHeight: 23, textAlign: "center" },
  star: { fontFamily: FONTS.uiMedium, fontSize: 14, lineHeight: 19, textAlign: "center" },
  place: { fontFamily: FONTS.uiMedium, fontSize: 48, lineHeight: 56, textAlign: "center" },
  line: { fontFamily: FONTS.uiRegular, fontSize: 19, lineHeight: 28, textAlign: "center", maxWidth: 310 },
  arabic: { fontFamily: FONTS.quran, fontSize: 24, lineHeight: 50, textAlign: "center", writingDirection: "rtl" },
});
