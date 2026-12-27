import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import { haptics } from "@/lib/haptics";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { SCENES } from "@/scenes";
import { Guard } from "@/scenes/Guard";
import { SceneGround } from "@/scenes/SceneGround";
import type { Gift, GiftPlace } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { GIFT_GARDEN, GIFT_SKY, PRIVATE_NAMES, THEMES, withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { ground } from "./art/sky";
import { DawnFrame } from "./Garden";
import { Opening } from "./Opening";
import { Arrive, Gilt, Pill } from "./parts";
import { Words } from "./Words";
import { frames, Windows, type Frame } from "./Windows";
import { useTilt, World } from "./World";

/*
  The heart of her welcome (owner, 25 and 26 Dec), one unbroken scene:

    the garden    pink and full of flowers, a few big words (Garden)
    the door      behind the flowers, made for her, her name on it; beyond, her places on one
                  shore, lit (Opening, Door)
    the garden    through the door: an arched window for each place (Windows;
                  owner, 27 Dec, in place of a night sky with a moon). She
                  opens any of them in any order (there is no order, and
                  nothing says there is one) and it grows into the whole
                  theme made for it
    the sunrise   when all have been opened, day breaks over the skyline of
                  them all, with an ayah

  Which places, and every word about them, come from the server with the
  gift (state/extras). Nothing about her is written here.
*/
const L = GIFT_SKY.light;
const OPEN_MS = 1250;
const CLOSE_MS = 800;
const IN_MS = 1500;
const DAWN_MS = 2600;
export const MOST_PLACES = 6;

/* The sun coming up behind the skyline. */
function Sun({ w, h, dawn }: { w: number; h: number; dawn: SharedValue<number> }) {
  const { tall, line } = ground(w);
  const S = w * 0.9;
  const st = useAnimatedStyle(() => ({ opacity: 0.65 * dawn.value, transform: [{ translateY: (1 - dawn.value) * 60 }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: (w - S) / 2, top: h - tall + line - 26 - S / 2, width: S, height: S }, st]}>
      <Svg width={S} height={S}>
        <Defs>
          <RadialGradient id="gift-sunrise" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={L.star} stopOpacity={1} />
            <Stop offset="0.12" stopColor={L.goldPale} stopOpacity={0.95} />
            <Stop offset="0.35" stopColor={L.gold} stopOpacity={0.45} />
            <Stop offset="1" stopColor={L.goldDeep} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={S / 2} cy={S / 2} r={S / 2} fill="url(#gift-sunrise)" />
      </Svg>
    </Animated.View>
  );
}

/* One place, growing out of its window until it fills the screen, and closing back into it. */
function Place({ place, from, still, onBack }: { place: GiftPlace; from: Frame; still: boolean; onBack: () => void }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const c = THEMES[place.look].colors;
  const scene = SCENES[place.look];
  const { x, y, w: fw, h: fh } = from;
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
  /* The window grows, the place behind it keeps still. */
  const hole = useAnimatedStyle(() => {
    const q = v.value;
    const arch = (fw / 2) * (1 - q);
    return { left: x * (1 - q), top: y * (1 - q), width: fw + (w - fw) * q, height: fh + (h - fh) * q, borderTopLeftRadius: arch, borderTopRightRadius: arch, borderBottomLeftRadius: 10 * (1 - q), borderBottomRightRadius: 10 * (1 - q), opacity: Math.min(1, q * 8) };
  });
  const inner = useAnimatedStyle(() => {
    return { left: -x * (1 - v.value), top: -y * (1 - v.value) };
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
            <Words at={800} still={still} text={place.label} style={{ fontFamily: FONTS.uiMedium, fontSize: 56, lineHeight: 68, letterSpacing: -1.5, color: c.ink }} />
            {place.line ? <Words at={1300} still={still} text={place.line} style={{ maxWidth: 345, fontFamily: FONTS.uiMedium, fontSize: 24, lineHeight: 33, color: c.ink }} /> : null}
            <Arrive at={1900} still={still}>
              <Text maxFontSizeMultiplier={1.15} style={[s.small, { fontSize: 17, lineHeight: 24, color: c.ink }]}>{`Your theme: ${PRIVATE_NAMES[place.look]}`}</Text>
            </Arrive>
          </View>
          <Arrive at={2200} still={still}>
            <Pill label="Back to the garden" c={c} onPress={back} />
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

/* The foot of the open sky at sunrise: just above the tallest tower. */
const skyFoot = (w: number, h: number) => {
  const { u, tall, line } = ground(w);
  return h - tall + line - 176 * u;
};

/* The ayah the day breaks on, in the middle of the sky between the blossom and the towers. */
function Sunrise({ gift, w, h, still, onNext }: { gift: Gift; w: number; h: number; still: boolean; onNext: () => void }) {
  const insets = useSafeAreaInsets();
  const end = gift.ending;
  const arabic = end?.ayah ? arabicOf(end.ayah) : null;
  const low = skyFoot(w, h);
  const k = Math.max(0.78, Math.min(1, (low - insets.top) / 440));
  return (
    <View testID="gift-sunrise" style={[StyleSheet.absoluteFill, { paddingBottom: insets.bottom + space(3) }]}>
      <View style={{ position: "absolute", left: MARGIN, right: MARGIN, top: insets.top + space(2) * k, height: low - insets.top - space(2) * k, alignItems: "center", justifyContent: "center", gap: space(1.5) * k }}>
        <Words at={200} still={still} text={"One sunrise,\nover all of your places"} style={{ fontFamily: FONTS.uiMedium, fontSize: 27 * k, lineHeight: 35 * k, letterSpacing: -0.5, color: GIFT_GARDEN.ink }} />
        {arabic ? (
          <Arrive at={1200} ms={1600} still={still}>
            <Text maxFontSizeMultiplier={1.1} selectable={false} style={[s.arabic, { fontSize: 25 * k, lineHeight: 50 * k, color: GIFT_GARDEN.ink }]}>
              {arabic}
            </Text>
          </Arrive>
        ) : null}
        {end ? <Words at={2200} still={still} text={end.text} style={{ maxWidth: 350, fontFamily: FONTS.uiMedium, fontSize: 21 * k, lineHeight: 29 * k, color: GIFT_GARDEN.ink }} /> : null}
        {end?.ref ? (
          <Arrive at={3000} still={still}>
            <Text maxFontSizeMultiplier={1.15} style={[s.small, { fontSize: 15 * k, color: GIFT_GARDEN.inkSoft }]}>
              {end.ref}
            </Text>
          </Arrive>
        ) : null}
      </View>
      <View pointerEvents="box-none" style={{ flex: 1, justifyContent: "flex-end" }}>
        <Arrive at={3600} still={still}>
          <Gilt dawn solid label="Continue" onPress={onNext} />
        </Arrive>
      </View>
    </View>
  );
}

type Phase = "shore" | "leaving" | "garden" | "dawn" | "sunrise";

export function Journey({ gift, still, onNext }: { gift: Gift; still: boolean; onNext: () => void }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const places = useMemo(() => (gift.places ?? []).slice(0, MOST_PLACES), [gift.places]);
  const [phase, setPhase] = useState<Phase>("shore");
  const [seen, setSeen] = useState<number[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  /* Going through the door, 0 to 1. */
  const cam = useSharedValue(0);
  const dawn = useSharedValue(0);
  const lit = useSharedValue(0);
  const garden = useSharedValue(0);
  const tilt = useTilt();
  const all = places.length > 0 && seen.length === places.length;
  const done = all && open === null && phase === "garden";
  useEffect(() => {
    if (phase === "leaving") {
      cam.value = withTiming(1, { duration: still ? 0 : IN_MS, easing: Easing.in(Easing.quad) });
      garden.value = withDelay(still ? 0 : IN_MS * 0.35, withTiming(1, { duration: still ? 0 : IN_MS * 0.65, easing: Easing.inOut(Easing.sin) }));
      const id = setTimeout(() => setPhase("garden"), still ? 0 : IN_MS);
      return () => clearTimeout(id);
    }
    if (phase === "dawn") {
      dawn.value = 1;
      garden.value = withTiming(0, { duration: still ? 0 : DAWN_MS, easing: Easing.inOut(Easing.sin) });
      const id = setTimeout(() => setPhase("sunrise"), still ? 0 : DAWN_MS - 500);
      return () => clearTimeout(id);
    }
  }, [cam, dawn, garden, phase, still]);
  /* Every window has been opened: a moment, and then the day breaks. */
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setPhase("dawn"), still ? 0 : 900);
    return () => clearTimeout(id);
  }, [done, still]);

  const top = insets.top + space(1.5);
  const at = useMemo(() => frames(places.length, w, h, top + 128), [places.length, w, h, top]);
  const air = useAnimatedStyle(() => ({ opacity: garden.value }));
  const morning = useAnimatedStyle(() => ({ opacity: 1 - garden.value }));
  const day = phase === "dawn" || phase === "sunrise";
  return (
    <View style={{ flex: 1 }}>
      <World w={w} h={h} dawn={dawn} lit={lit} tilt={tilt} still={still} day={day} />
      {day ? <Sun w={w} h={h} dawn={dawn} /> : null}
      {day ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, morning]}>
          <DawnFrame w={w} h={h} birds={skyFoot(w, h)} tilt={tilt} still={still} />
        </Animated.View>
      ) : null}
      {phase === "shore" || phase === "leaving" ? <Opening gift={gift} w={w} h={h} cam={cam} lit={lit} tilt={tilt} still={still} leaving={phase === "leaving"} onIn={() => setPhase((p) => (p === "shore" ? "leaving" : p))} /> : null}
      {phase === "leaving" || phase === "garden" || phase === "dawn" ? (
        <Animated.View testID="gift-windows" pointerEvents={phase === "garden" ? "box-none" : "none"} style={[StyleSheet.absoluteFill, air]}>
          <Windows
            places={places}
            tilt={tilt}
            at={at}
            w={w}
            h={h}
            seen={seen}
            still={still}
            onOpen={(k) => {
              if (open !== null || phase !== "garden" || done) return;
              haptics.hold();
              setOpen(k);
            }}
          />
          <View pointerEvents="none" style={{ position: "absolute", left: MARGIN, right: MARGIN, top, alignItems: "center", gap: space(0.5) }}>
            <Words still={still} at={300} text="Places that are part of you" style={{ fontFamily: FONTS.uiMedium, fontSize: 28, lineHeight: 38, letterSpacing: -0.5, color: GIFT_GARDEN.ink }} />
            <Words still={still} at={600} text={"I made each one into a theme, just for you.\nTouch one to step inside."} style={{ fontFamily: FONTS.uiMedium, fontSize: 17, lineHeight: 25, color: GIFT_GARDEN.inkSoft }} />
          </View>
          {/* Never stuck here: the way on is always there, quietly. */}
          {!all && phase === "garden" ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Skip" hitSlop={14} onPress={onNext} style={{ position: "absolute", bottom: insets.bottom + space(1), alignSelf: "center", paddingHorizontal: space(2.5), paddingVertical: space(0.75), borderRadius: 20, backgroundColor: withAlpha(GIFT_GARDEN.white, 0.9) }}>
              <Text maxFontSizeMultiplier={1.15} style={[s.small, { fontSize: 16, lineHeight: 22, color: GIFT_GARDEN.ink }]}>
                Skip
              </Text>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}
      {phase === "sunrise" ? <Sunrise gift={gift} w={w} h={h} still={still} onNext={onNext} /> : null}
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
  small: { fontFamily: FONTS.uiMedium, fontSize: 14, lineHeight: 20, textAlign: "center" },
  arabic: { fontFamily: FONTS.quran, fontSize: 25, lineHeight: 52, textAlign: "center", writingDirection: "rtl" },
});
