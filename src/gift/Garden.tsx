import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { haptics } from "@/lib/haptics";
import type { Gift } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { GIFT_GARDEN as G } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { border, canopy, grove, loose, vista, wing } from "./art/garden";
import { rnd } from "./art/sky";
import { Arrive } from "./parts";
import { Words } from "./Words";
import type { Tilt } from "./World";

/*
  Where her welcome begins (owner, 27 Dec): a pink garden full of flowers,
  painted as deep as the themes, with a few big words in its sky. They are
  the giver's own words, said to her. A touch turns to the next words,
  and the last one parts the flowers, with the door standing behind them.
*/
const PART_MS = 1700;
const TURN_MS = 420;

/* One layer of the landscape: how far it moves with the phone (`lean`), and where it goes as the garden parts. */
function Layer({ xml, w, h, top = 0, lean, part, tilt, x = 0, y = 0, grow = 0 }: { xml: string; w: number; h: number; top?: number; lean: number; part: SharedValue<number>; tilt: Tilt; x?: number; y?: number; grow?: number }) {
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: tilt.x.value * lean + x * part.value * w }, { translateY: tilt.y.value * lean * 0.6 + y * part.value * h }, { scale: 1.04 + part.value * grow }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top, width: w, height: h }, st]}>
      <SvgXml xml={xml} width={w} height={h} />
    </Animated.View>
  );
}

const wrap = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

/*
  The landscape in its layers, far to near: each leans more with the phone
  the nearer it is, and as the garden parts the near ones go to the sides
  and the far ones come closer, as if she were walking into it. `low` sets
  it further down the screen, without its boughs, for what stands in the sky.
*/
export function Landscape({ w, h, part, tilt, low = 0, children }: { w: number; h: number; part: SharedValue<number>; tilt: Tilt; low?: number; /* What is on the air, behind the nearest flowers. */ children?: ReactNode }) {
  const xml = useMemo(() => ({ vista: wrap(w, h, vista(w, h)), gl: wrap(w, h, grove("l", w, h)), gr: wrap(w, h, grove("r", w, h)), cl: wrap(w, h, canopy("l", w)), cr: wrap(w, h, canopy("r", w)), bl: wrap(w, h, border("l", w, h)), br: wrap(w, h, border("r", w, h)) }), [w, h]);
  const all = { w, h, part, tilt };
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden", backgroundColor: G.skyTop }]}>
      <Layer {...all} xml={xml.vista} top={low} lean={3} grow={0.32} />
      <Layer {...all} xml={xml.gl} top={low} lean={8} x={-0.4} grow={0.4} />
      <Layer {...all} xml={xml.gr} top={low} lean={8} x={0.4} grow={0.4} />
      {children}
      {low ? null : (
        <>
          <Layer {...all} xml={xml.cl} lean={13} x={-0.6} y={-0.12} grow={0.3} />
          <Layer {...all} xml={xml.cr} lean={13} x={0.6} y={-0.12} grow={0.3} />
        </>
      )}
      <Layer {...all} xml={xml.bl} top={low * 0.62} lean={20} x={-0.75} y={0.2} grow={0.5} />
      <Layer {...all} xml={xml.br} top={low * 0.62} lean={20} x={0.75} y={0.2} grow={0.5} />
    </View>
  );
}

/* A petal on the air, falling slowly. */
function Petal({ k, w, h }: { k: number; w: number; h: number }) {
  const s = 11 + rnd(k + 11) * 9;
  const xml = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">${loose(s, k)}</svg>`, [k, s]);
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withRepeat(withTiming(1, { duration: 13_000 + rnd(k + 3) * 8000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(v);
  }, [k, v]);
  const begin = (k * 0.618) % 1;
  const left = w * ((k * 0.381 + 0.08) % 1);
  const st = useAnimatedStyle(() => {
    const q = (v.value + begin) % 1;
    return { opacity: Math.min(1, q * 8) * Math.min(1, (1 - q) * 5), transform: [{ translateX: Math.sin(q * 9 + begin * 7) * 26 }, { translateY: -30 + q * h * 0.92 }, { rotate: `${q * 420 + begin * 360}deg` }] };
  });
  return (
    <Animated.View style={[{ position: "absolute", left, top: 0, width: s, height: s }, st]}>
      <SvgXml xml={xml} width={s} height={s} />
    </Animated.View>
  );
}

/* A butterfly, wandering over the meadow. Its wings beat in bursts, and rest open between. */
function Butterfly({ k, w, h }: { k: number; w: number; h: number }) {
  const s = [17, 13, 15][k % 3];
  const xml = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${s * 1.1}" height="${s * 1.4}" viewBox="0 0 ${s * 1.1} ${s * 1.4}">${wing(s, k)}</svg>`, [k, s]);
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withRepeat(withTiming(1, { duration: 24_000 + k * 5000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(v);
  }, [k, v]);
  const cx = w * [0.3, 0.72, 0.5][k % 3];
  const cy = h * [0.7, 0.66, 0.78][k % 3];
  const go = useAnimatedStyle(() => {
    const a = v.value * 6.2832;
    return { transform: [{ translateX: cx + Math.sin(a + k * 2) * w * 0.2 }, { translateY: cy + Math.sin(a * 2 + k) * h * 0.035 + Math.sin(a * 7) * 5 }, { rotate: `${Math.cos(a + k * 2) * 24}deg` }] };
  });
  const beat = (side: 1 | -1) => {
    "worklet";
    const a = v.value * 6.2832;
    const awake = Math.max(0, Math.min(1, Math.sin(a * 5 + k) * 2 + 0.9));
    return side * (0.95 - 0.7 * awake * (0.5 + 0.5 * Math.sin(a * 60)));
  };
  const right = useAnimatedStyle(() => ({ transform: [{ scaleX: beat(1) }] }));
  const left = useAnimatedStyle(() => ({ transform: [{ scaleX: beat(-1) }] }));
  const half = { position: "absolute" as const, left: 0, top: -s * 0.7, width: s * 1.1, height: s * 1.4, transformOrigin: [0, s * 0.7, 0] as [number, number, number] };
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, go]}>
      <Animated.View style={[half, left]}>
        <SvgXml xml={xml} width={s * 1.1} height={s * 1.4} />
      </Animated.View>
      <Animated.View style={[half, right]}>
        <SvgXml xml={xml} width={s * 1.1} height={s * 1.4} />
      </Animated.View>
      <View style={{ position: "absolute", left: -1, top: -s * 0.38, width: 2, height: s * 0.62, borderRadius: 1, backgroundColor: G.ink }} />
    </Animated.View>
  );
}

export function Petals({ w, h, still }: { w: number; h: number; still: boolean }) {
  return still ? null : (
    <>
      {Array.from({ length: 9 }, (_, k) => (
        <Petal key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

export function Garden({ gift, tilt, w, h, still, onDoor }: { gift: Gift; tilt: Tilt; w: number; h: number; still: boolean; /* The flowers have parted. */ onDoor: () => void }) {
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const [turning, setTurning] = useState(false);
  const part = useSharedValue(0);
  const say = useSharedValue(1);
  const next = () => {
    if (turning) return;
    haptics.select();
    if (still) return page === 0 ? setPage(1) : onDoor();
    setTurning(true);
    say.value = withTiming(0, { duration: TURN_MS, easing: Easing.out(Easing.quad) });
    if (page === 1) part.value = withDelay(180, withTiming(1, { duration: PART_MS, easing: Easing.inOut(Easing.cubic) }));
  };
  /* By the clock rather than an animation's end, so she can never be left waiting. */
  useEffect(() => {
    if (!turning) return;
    const id = setTimeout(
      () => {
        if (page === 1) return onDoor();
        say.value = 1;
        setPage(1);
        setTurning(false);
      },
      page === 1 ? PART_MS + 200 : TURN_MS,
    );
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turning, page]);
  const air = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.max(0, part.value - 0.45) / 0.5) }));
  const words = useAnimatedStyle(() => ({ opacity: say.value }));
  const big = { fontFamily: FONTS.uiMedium, color: G.ink, letterSpacing: -0.5 };
  return (
    <View testID="gift-garden" style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, air]}>
        <Landscape w={w} h={h} part={part} tilt={tilt}>
          <Petals w={w} h={h} still={still} />
          {still ? null : [0, 1, 2].map((k) => <Butterfly key={k} k={k} w={w} h={h} />)}
        </Landscape>
      </Animated.View>
      <Pressable accessibilityRole="button" accessibilityLabel="Next" onPress={next} style={StyleSheet.absoluteFill} />
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: MARGIN, right: MARGIN, top: Math.max(insets.top + space(6), h * 0.17), height: h * 0.34, justifyContent: "center" }, words]}>
        {page === 0 ? (
          <View key="hello" style={{ gap: space(1) }}>
            <Words at={400} still={still} text="Assalamu alaikum," style={[big, { fontSize: 32, lineHeight: 42 }]} />
            <Words at={900} still={still} text={gift.name} style={[big, { fontSize: 88, lineHeight: 104, letterSpacing: -3 }]} />
          </View>
        ) : (
          <View key="by" style={{ gap: space(2) }}>
            <Words at={100} still={still} text={"I built this\nfor you."} style={[big, { fontSize: 50, lineHeight: 58, letterSpacing: -1.5 }]} />
            <Words at={800} still={still} text="No one else has one." style={[big, { fontSize: 25, lineHeight: 34, color: G.inkSoft }]} />
          </View>
        )}
        <Arrive key={`t${page}`} at={1700} still={still} style={{ marginTop: space(3) }}>
          <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: FONTS.uiMedium, fontSize: 17, lineHeight: 24, color: G.inkSoft, textAlign: "center" }}>
            Tap to continue
          </Text>
        </Arrive>
      </Animated.View>
    </View>
  );
}
