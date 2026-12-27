import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { haptics } from "@/lib/haptics";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { SCENES } from "@/scenes";
import { Guard } from "@/scenes/Guard";
import { SceneGround } from "@/scenes/SceneGround";
import type { Gift, GiftPlace } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { useFontsReady } from "@/theme/lazyFonts";
import { GIFT_SKY, PRIVATE_NAMES, SCENE_SKY, THEMES, withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { ground } from "./art/sky";
import { Letters, PLACE_WAY } from "./Letters";
import { Opening } from "./Opening";
import { Arrive, Gilt, Pill } from "./parts";
import { MOON_AT, useTilt, World } from "./World";

/*
  The heart of her welcome (owner, 25 and 26 Dec), one unbroken scene:

    the door      made for her, her name on it; beyond, her places on one
                  shore, lit (Opening, Door)
    looking up    the camera climbs from there into the high sky (World)
    the sky       each place is a small lit world by the moon. She opens any
                  of them in any order (there is no order, and nothing says
                  there is one) and it grows into the whole theme made for it
    the sunrise   when all have been opened they come together into one
                  light, the camera comes down to the same skyline, and
                  that light is the sunrise, over an ayah

  Which places, and every word about them, come from the server with the
  gift (state/extras). Nothing about her is written here.
*/
const L = GIFT_SKY.light;
const OPEN_MS = 1250;
const CLOSE_MS = 800;
const UP_MS = 3600;
const DOWN_MS = 4200;
const GATHER_MS = 2000;
export const MOST_PLACES = 6;
const ORB = 78;

/* Where the worlds sit round the moon. */
export function spots(count: number, w: number, h: number): { x: number; y: number }[] {
  const turns = count === 4 ? [-126, -49, 51, 128] : Array.from({ length: count }, (_, k) => -118 + (360 / Math.max(1, count)) * k);
  return turns.map((t) => ({ x: w / 2 + Math.cos((t * Math.PI) / 180) * w * 0.33, y: h * MOON_AT + Math.sin((t * Math.PI) / 180) * h * 0.25 }));
}

/* A place as a little world: its own theme, still, inside a glass ball with a ring of light. */
function Orb({ k, place, seen, still, x, y, to, gather, onPress }: { k: number; place: GiftPlace; seen: boolean; still: boolean; x: number; y: number; /* Where they all come together. */ to: { x: number; y: number }; gather: SharedValue<number>; onPress: () => void }) {
  const on = useSharedValue(still ? 1 : 0);
  const b = useSharedValue(0);
  const f = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    on.value = withDelay(250 + k * 330, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
    b.value = withDelay(k * 500, withRepeat(withTiming(1, { duration: 2100, easing: Easing.inOut(Easing.sin) }), -1, true));
    f.value = withDelay(k * 700, withRepeat(withSequence(withTiming(1, { duration: 3400, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 3400, easing: Easing.inOut(Easing.sin) })), -1, true));
    const id = setTimeout(() => haptics.select(), 250 + k * 330);
    return () => {
      clearTimeout(id);
      cancelAnimation(b);
      cancelAnimation(f);
    };
  }, [b, f, k, on, still]);
  const dx = to.x - x;
  const dy = to.y - y;
  const all = useAnimatedStyle(() => {
    /* Coming together, each swings in on a slight curve. */
    const q = gather.value;
    const side = Math.sin(q * 3.1416) * 0.35;
    return { opacity: Math.min(1, on.value * 2) * Math.max(0, Math.min(1, (1 - q) * 5)), transform: [{ translateX: dx * q - dy * side }, { translateY: dy * q + dx * side + f.value * 4 }, { scale: (0.2 + 0.8 * on.value) * (1 - 0.6 * q) }] };
  });
  const halo = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * b.value + (1 - on.value) * 0.5, transform: [{ scale: 1 + 0.08 * b.value + (1 - on.value) * 1.4 }] }));
  const H = ORB * 2.1;
  const sky = SCENE_SKY[place.look];
  const scene = SCENES[place.look];
  /* The theme drawn small, its skyline in the middle of the ball. */
  const sw = 150;
  const sh = 325;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={place.label} onPress={onPress} style={{ position: "absolute", left: x - 75, top: y - ORB / 2, width: 150, alignItems: "center" }}>
      <Animated.View style={[{ alignItems: "center" }, all]}>
        <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 75 - H / 2, top: ORB / 2 - H / 2, width: H, height: H }, { marginLeft: (ORB - 150) / 2 }, halo]}>
          <Svg width={H} height={H}>
            <Defs>
              <RadialGradient id={`gift-o-${place.look}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0.4" stopColor={seen ? L.gold : sky.low} stopOpacity={0.75} />
                <Stop offset="0.62" stopColor={seen ? L.gold : sky.low} stopOpacity={0.24} />
                <Stop offset="1" stopColor={sky.low} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={H / 2} cy={H / 2} r={H / 2} fill={`url(#gift-o-${place.look})`} />
          </Svg>
        </Animated.View>
        <View style={{ width: ORB, height: ORB, borderRadius: ORB / 2, overflow: "hidden", backgroundColor: sky.mid, borderWidth: seen ? 2 : 1.2, borderColor: seen ? L.goldPale : L.gold }}>
          <View pointerEvents="none" style={{ position: "absolute", left: (ORB - sw) / 2, top: ORB / 2 - sh * 0.68, width: sw, height: sh }}>
            <Svg width={sw} height={sh} style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id={`gift-os-${place.look}`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={sky.top} />
                  <Stop offset="0.55" stopColor={sky.mid} />
                  <Stop offset="1" stopColor={sky.low} />
                </LinearGradient>
              </Defs>
              <Rect width={sw} height={sh} fill={`url(#gift-os-${place.look})`} />
            </Svg>
            <Guard what={`gift orb ${place.look}`} color={GIFT_SKY.ink.night}>
              <scene.Scenery w={sw} h={sh} still />
            </Guard>
          </View>
          {/* The shine of the glass. */}
          <Svg width={ORB} height={ORB} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <RadialGradient id={`gift-og-${place.look}`} cx="32%" cy="22%" r="75%">
                <Stop offset="0" stopColor={L.star} stopOpacity={0.5} />
                <Stop offset="0.35" stopColor={L.star} stopOpacity={0.06} />
                <Stop offset="0.8" stopColor={GIFT_SKY.night.top} stopOpacity={0.05} />
                <Stop offset="1" stopColor={GIFT_SKY.night.top} stopOpacity={0.5} />
              </RadialGradient>
            </Defs>
            <Circle cx={ORB / 2} cy={ORB / 2} r={ORB / 2} fill={`url(#gift-og-${place.look})`} />
          </Svg>
        </View>
        <Text maxFontSizeMultiplier={1.15} style={[s.orb, { color: seen ? L.goldPale : GIFT_SKY.ink.night }]}>
          {place.label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/* The light the places make when they come together. It goes down with the camera to the skyline, and is the sun. */
function Gathered({ w, h, gather, cam }: { w: number; h: number; gather: SharedValue<number>; cam: SharedValue<number> }) {
  const { tall, line } = ground(w);
  const down = h - tall + line - 26 - h * MOON_AT;
  const S = w * 1.5;
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, (gather.value - 0.55) / 0.45);
    const low = 1 - cam.value;
    return { opacity: q * (1 - 0.35 * low), transform: [{ translateY: low * down }, { scale: (0.15 + 0.85 * q) * (1 - 0.45 * low) }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: (w - S) / 2, top: h * MOON_AT - S / 2, width: S, height: S }, st]}>
      <Svg width={S} height={S}>
        <Defs>
          <RadialGradient id="gift-gathered" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={L.star} stopOpacity={1} />
            <Stop offset="0.12" stopColor={L.goldPale} stopOpacity={0.95} />
            <Stop offset="0.35" stopColor={L.gold} stopOpacity={0.45} />
            <Stop offset="1" stopColor={L.goldDeep} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={S / 2} cy={S / 2} r={S / 2} fill="url(#gift-gathered)" />
      </Svg>
    </Animated.View>
  );
}

/* One place, growing out of its little world until it fills the screen, and closing back into it. */
function Place({ place, from, still, onBack }: { place: GiftPlace; from: { x: number; y: number }; still: boolean; onBack: () => void }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const c = THEMES[place.look].colors;
  const scene = SCENES[place.look];
  const first = ORB / 2;
  const way = PLACE_WAY[place.look] ?? "turn";
  const full = Math.hypot(Math.max(from.x, w - from.x), Math.max(from.y, h - from.y)) + 8;
  const { x, y } = from;
  const v = useSharedValue(still ? 1 : 0);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (!still) v.value = withTiming(1, { duration: OPEN_MS, easing: Easing.inOut(Easing.cubic) });
  }, [still, v]);
  const back = () => {
    if (closing) return;
    haptics.select();
    if (still) return onBack();
    setClosing(true);
    v.value = withTiming(0, { duration: CLOSE_MS, easing: Easing.inOut(Easing.cubic) });
  };
  /* By the clock rather than the animation's own end, so she can never be left inside. */
  const leave = useRef(onBack);
  leave.current = onBack;
  useEffect(() => {
    if (!closing) return;
    const id = setTimeout(() => leave.current(), CLOSE_MS);
    return () => clearTimeout(id);
  }, [closing]);
  /* A round window onto the place: the window grows, the place behind it keeps still. */
  const hole = useAnimatedStyle(() => {
    const r = first + (full - first) * v.value;
    return { left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, opacity: Math.min(1, v.value * 10) };
  });
  const inner = useAnimatedStyle(() => {
    const r = first + (full - first) * v.value;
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
        <Pressable accessible={false} onPress={back} style={{ flex: 1, paddingTop: insets.top + space(5), paddingHorizontal: MARGIN, paddingBottom: insets.bottom + space(3) }}>
          <View style={{ flex: 1, alignItems: "center", gap: space(1) }}>
            <Letters way={way} at={800} ms={1900} still={still} text={place.label} style={{ fontFamily: FONTS.arabicRegular, fontSize: 52, lineHeight: 70, color: c.ink }} />
            {place.line ? <Letters way={way} by="word" at={1900} still={still} text={place.line} box={{ maxWidth: 322 }} style={{ fontFamily: FONTS.arabicRegular, fontSize: 21, lineHeight: 31, color: c.ink }} /> : null}
            <Arrive at={3400} still={still}>
              <Text maxFontSizeMultiplier={1.15} style={[s.small, { color: c.inkSoft }]}>{`Your theme: ${PRIVATE_NAMES[place.look]}`}</Text>
            </Arrive>
          </View>
          <Arrive at={2600} still={still}>
            <Pill label="Back to the sky" c={c} onPress={back} />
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

/* The ayah the day breaks on. */
function Sunrise({ gift, still, onNext }: { gift: Gift; still: boolean; onNext: () => void }) {
  const insets = useSafeAreaInsets();
  const end = gift.ending;
  const arabic = end?.ayah ? arabicOf(end.ayah) : null;
  return (
    <View testID="gift-sunrise" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + space(6), paddingBottom: insets.bottom + space(3), paddingHorizontal: MARGIN }]}>
      <View style={{ flex: 1, alignItems: "center", gap: space(1.5) }}>
        {arabic ? (
          <Arrive at={200} ms={1600} still={still}>
            <Text maxFontSizeMultiplier={1.1} selectable={false} style={[s.arabic, { color: GIFT_SKY.ink.dawn }]}>
              {arabic}
            </Text>
          </Arrive>
        ) : null}
        {end ? <Letters way="dawn" by="word" at={1400} ms={2600} still={still} text={end.text} box={{ maxWidth: 320 }} style={{ fontFamily: FONTS.arabicRegular, fontSize: 21, lineHeight: 31, color: GIFT_SKY.ink.dawn }} /> : null}
        {end?.ref ? (
          <Arrive at={2800} still={still}>
            <Text maxFontSizeMultiplier={1.15} style={[s.small, { color: GIFT_SKY.ink.dawnSoft }]}>
              {end.ref}
            </Text>
          </Arrive>
        ) : null}
      </View>
      <Arrive at={3200} still={still}>
        <Gilt dawn label="Continue" onPress={onNext} />
      </Arrive>
    </View>
  );
}

type Phase = "horizon" | "rising" | "sky" | "falling" | "sunrise";

export function Journey({ gift, still, onNext }: { gift: Gift; still: boolean; onNext: () => void }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  /* Amiri's own slanted letters for the explanation; upright until they are here. */
  const italic = useFontsReady(["Amiri_400Regular_Italic"]) ? "Amiri_400Regular_Italic" : FONTS.arabicRegular;
  const places = useMemo(() => (gift.places ?? []).slice(0, MOST_PLACES), [gift.places]);
  const [phase, setPhase] = useState<Phase>("horizon");
  const [written, setWritten] = useState(false);
  const [seen, setSeen] = useState<number[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const cam = useSharedValue(0);
  const dawn = useSharedValue(0);
  const lit = useSharedValue(0);
  const gather = useSharedValue(0);

  const rise = useCallback(() => {
    setPhase((at) => (at === "horizon" ? "rising" : at));
  }, []);
  const tilt = useTilt(written && phase === "horizon" && !still, rise);
  useEffect(() => {
    if (phase === "rising") {
      cam.value = withTiming(1, { duration: still ? 0 : UP_MS, easing: Easing.inOut(Easing.cubic) });
      const id = setTimeout(() => setPhase("sky"), still ? 0 : UP_MS - 500);
      return () => clearTimeout(id);
    }
    if (phase === "falling") {
      dawn.value = withDelay(still ? 0 : 900, withTiming(1, { duration: still ? 0 : DOWN_MS - 900, easing: Easing.inOut(Easing.sin) }));
      cam.value = withTiming(0, { duration: still ? 0 : DOWN_MS, easing: Easing.inOut(Easing.cubic) });
      const id = setTimeout(() => setPhase("sunrise"), still ? 0 : DOWN_MS - 700);
      return () => clearTimeout(id);
    }
  }, [cam, dawn, phase, still]);

  const all = places.length > 0 && seen.length === places.length;
  const joining = all && open === null && phase === "sky";
  useEffect(() => {
    if (!joining) return;
    gather.value = withDelay(still ? 0 : 500, withTiming(1, { duration: still ? 0 : GATHER_MS, easing: Easing.inOut(Easing.cubic) }));
    const id = setTimeout(
      () => {
        haptics.hold();
        setPhase("falling");
      },
      still ? 0 : 500 + GATHER_MS,
    );
    return () => clearTimeout(id);
  }, [gather, joining, still]);

  const at = useMemo(() => spots(places.length, w, h), [places.length, w, h]);
  const words = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (cam.value - 0.8) / 0.2)) }));
  const title = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - gather.value * 3) }));
  const lean = useAnimatedStyle(() => ({ transform: [{ translateX: tilt.x.value * 24 }, { translateY: tilt.y.value * 24 }] }));
  const day = phase === "falling" || phase === "sunrise";
  return (
    <View style={{ flex: 1 }}>
      <World w={w} h={h} cam={cam} dawn={dawn} lit={lit} tilt={tilt} still={still} up={phase === "sky"} day={day} />
      {phase === "horizon" || phase === "rising" ? <Opening gift={gift} w={w} h={h} cam={cam} lit={lit} tilt={tilt} still={still} rising={phase === "rising"} onWritten={() => setWritten(true)} onUp={rise} /> : null}
      {phase === "sky" || phase === "falling" ? (
        <Animated.View testID="gift-stars" pointerEvents={phase === "sky" ? "box-none" : "none"} style={[StyleSheet.absoluteFill, words]}>
          <Animated.View pointerEvents="none" style={[{ paddingTop: insets.top + space(1.5), paddingHorizontal: MARGIN, alignItems: "center", gap: space(0.5) }, title]}>
            <Letters way="stars" still={still} text="Places that are part of you" style={{ fontFamily: FONTS.arabicRegular, fontSize: 31, lineHeight: 42, color: GIFT_SKY.ink.night }} />
            <Letters way="stars" by="word" at={900} still={still} text="I made each one into a theme, just for you. No one else has them. Touch one to step inside." box={{ maxWidth: 330 }} style={{ fontFamily: italic, fontSize: 18, lineHeight: 26, color: GIFT_SKY.ink.soft }} />
          </Animated.View>
          <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, lean]}>
            {places.map((p, k) => (
              <Orb
                key={p.look}
                k={k}
                place={p}
                seen={seen.includes(k)}
                still={still}
                x={at[k].x}
                y={at[k].y}
                to={{ x: w / 2, y: h * MOON_AT }}
                gather={gather}
                onPress={() => {
                  if (open !== null || phase !== "sky" || joining) return;
                  haptics.hold();
                  setOpen(k);
                }}
              />
            ))}
          </Animated.View>
          {/* Never stuck here: the way on is always there, quietly. */}
          {!all && phase === "sky" ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Skip" hitSlop={14} onPress={onNext} style={{ position: "absolute", bottom: insets.bottom + space(1.5), alignSelf: "center" }}>
              <Text maxFontSizeMultiplier={1.15} style={[s.small, { color: withAlpha(GIFT_SKY.ink.night, 0.7) }]}>
                Skip
              </Text>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}
      {joining || day ? <Gathered w={w} h={h} gather={gather} cam={cam} /> : null}
      {phase === "sunrise" ? <Sunrise gift={gift} still={still} onNext={onNext} /> : null}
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
  orb: { fontFamily: FONTS.arabicRegular, fontSize: 19, lineHeight: 28, textAlign: "center", marginTop: 4 },
  small: { fontFamily: FONTS.uiMedium, fontSize: 14, lineHeight: 20, textAlign: "center" },
  arabic: { fontFamily: FONTS.quran, fontSize: 25, lineHeight: 52, textAlign: "center", writingDirection: "rtl" },
});
