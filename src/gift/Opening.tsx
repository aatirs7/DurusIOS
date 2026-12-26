import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";

import { haptics } from "@/lib/haptics";
import type { Gift, NameInk } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { GIFT_SKY } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { rnd } from "./art/sky";
import { Letters } from "./Letters";
import { Arrive, Gilt } from "./parts";
import type { Tilt } from "./World";

/*
  The first thing she sees (owner, 26 Dec: the first one was boring). One
  light over a dark horizon. She touches it: it breaks into sparks that
  swirl out and come to rest as her name, and below, the lamps of her places
  come on. "Look up", by the button or by raising the phone, lets go of the
  name: its sparks fall past as the camera climbs.

  The name's shape comes from the server with the gift (state/extras,
  nameInk). Without it the sparks open into a ring round the written name.
*/
const L = GIFT_SKY.light;
const TINTS = [L.star, L.warm, L.goldPale, L.star, L.blush, L.cool];
export const WRITE_MS = 3400;

const round = (): NameInk => {
  const p: number[] = [];
  for (let i = 0; i < 110; i++) p.push(500 + 480 * Math.cos((i / 110) * 6.2832), 575 + 480 * Math.sin((i / 110) * 6.2832));
  return { w: 1000, h: 1151, d: "", p };
};

type Spot = { x: number; y: number };

function Spark({ k, count, from, to, p, cam, w, h }: { k: number; count: number; from: Spot; to: Spot; p: SharedValue<number>; cam: SharedValue<number>; w: number; h: number }) {
  const size = 2 + rnd(k + 5) * 2.4;
  const angle = rnd(k + 40) * 6.2832;
  const reach = w * (0.22 + rnd(k + 90) * 0.42);
  const turn = 1.5 + rnd(k + 130) * 0.9;
  /* Out, round and in. */
  const ax = from.x + Math.cos(angle) * reach;
  const ay = from.y + Math.sin(angle) * reach * 0.9;
  const bx = from.x + Math.cos(angle + turn) * reach * 1.05;
  const by = from.y + Math.sin(angle + turn) * reach * 0.95;
  /* In the order a pen would write it: the points come sorted from the right. */
  const late = (k / count) * 0.3;
  const drop = 0.7 + rnd(k + 170) * 0.9;
  const { x: fx, y: fy } = from;
  const { x: tx, y: ty } = to;
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (p.value - late) / 0.62));
    const e = q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q);
    const n = 1 - e;
    const x = n * n * n * fx + 3 * n * n * e * ax + 3 * n * e * e * bx + e * e * e * tx;
    const y = n * n * n * fy + 3 * n * n * e * ay + 3 * n * e * e * by + e * e * e * ty;
    /* Looking up: each lets go and streaks down past. */
    const u = cam.value;
    const lit = p.value <= 0 ? 0 : Math.min(1, q * 8);
    /* Once the name is whole its sparks rest inside it, faint. */
    const rest = 1 - 0.7 * Math.max(0, Math.min(1, (p.value - 0.9) / 0.1));
    return {
      opacity: lit * (u > 0 ? Math.max(0, 1 - u * 1.5) : rest),
      transform: [{ translateX: x + (x - fx) * u * 0.7 }, { translateY: y + u * u * h * 1.7 * drop }, { scale: 1 + (1 - e) * 0.9 * Math.sin(q * 3.1416) }, { scaleY: 1 + u * 26 * (1 - u * 0.5) }],
    };
  });
  return <Animated.View style={[{ position: "absolute", left: -size / 2, top: -size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: TINTS[k % TINTS.length] }, st]} />;
}

/* The name, filled in once the sparks are home, with a soft gold light behind it that breathes. */
function Solid({ ink, name, box, p, cam, still }: { ink: NameInk; name: string; box: { x: number; y: number; w: number; h: number }; p: SharedValue<number>; cam: SharedValue<number>; still: boolean }) {
  const b = useSharedValue(1);
  useEffect(() => {
    if (still) return;
    b.value = withRepeat(withTiming(0.55, { duration: 2400, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(b);
  }, [b, still]);
  const body = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (p.value - 0.8) / 0.2)) * Math.max(0, 1 - cam.value * 7) }));
  const glow = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (p.value - 0.55) / 0.45)) * b.value * Math.max(0, 1 - cam.value * 4) }));
  const g = box.w * 1.9;
  return (
    <>
      <Animated.View style={[{ position: "absolute", left: box.x + box.w / 2 - g / 2, top: box.y + box.h / 2 - g / 2, width: g, height: g }, glow]}>
        <Svg width={g} height={g}>
          <Defs>
            <RadialGradient id="gift-n-glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={L.gold} stopOpacity={0.42} />
              <Stop offset="0.5" stopColor={L.goldDeep} stopOpacity={0.14} />
              <Stop offset="1" stopColor={L.goldDeep} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={g / 2} cy={g / 2} r={g / 2} fill="url(#gift-n-glow)" />
        </Svg>
      </Animated.View>
      <Animated.View accessible accessibilityLabel={name} style={[{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, alignItems: "center", justifyContent: "center" }, body]}>
        {ink.d ? (
          <Svg width={box.w} height={box.h} viewBox={`0 0 ${ink.w} ${ink.h}`}>
            <Defs>
              <LinearGradient id="gift-n-gold" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={L.star} />
                <Stop offset="0.45" stopColor={L.goldPale} />
                <Stop offset="0.75" stopColor={L.gold} />
                <Stop offset="1" stopColor={L.goldPale} />
              </LinearGradient>
            </Defs>
            <Path d={ink.d} fill="url(#gift-n-gold)" />
          </Svg>
        ) : (
          <Text allowFontScaling={false} style={{ fontFamily: FONTS.arabicBold, fontSize: box.w * 0.4, color: L.goldPale }}>
            {name}
          </Text>
        )}
      </Animated.View>
    </>
  );
}

/* The one light, waiting. */
function Light({ at, touched, still, onTouch }: { at: Spot; touched: boolean; still: boolean; onTouch: () => void }) {
  const b = useSharedValue(still ? 1 : 0);
  const turn = useSharedValue(0);
  const go = useSharedValue(0);
  const near = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    b.value = withDelay(500, withRepeat(withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.sin) }), -1, true));
    turn.value = withRepeat(withTiming(360, { duration: 40_000, easing: Easing.linear }), -1, false);
    return () => {
      cancelAnimation(b);
      cancelAnimation(turn);
    };
  }, [b, still, turn]);
  useEffect(() => {
    if (touched) go.value = withTiming(1, { duration: still ? 0 : 900, easing: Easing.out(Easing.cubic) });
  }, [go, still, touched]);
  const S = 190;
  const core = useAnimatedStyle(() => ({ opacity: 1 - go.value, transform: [{ scale: (0.82 + 0.18 * b.value + 0.35 * near.value) * (1 + go.value * 1.6) }] }));
  const rays = useAnimatedStyle(() => ({ opacity: (0.35 + 0.5 * b.value) * (1 - go.value), transform: [{ rotate: `${turn.value}deg` }, { scale: 0.9 + 0.12 * b.value + 0.4 * near.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: go.value <= 0 ? 0 : 0.9 * (1 - go.value), transform: [{ scale: 0.1 + go.value * 3.4 }] }));
  let star = "";
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.2832;
    const r = i % 2 ? 7 : i % 4 ? 40 : 66;
    star += `${i ? "L" : "M"}${(95 + r * Math.cos(a)).toFixed(1)} ${(95 + r * Math.sin(a)).toFixed(1)}`;
  }
  const fill = { position: "absolute" as const, left: 0, top: 0, width: S, height: S };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Touch the light"
      disabled={touched}
      onPressIn={() => {
        near.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) });
      }}
      onPressOut={() => {
        near.value = withTiming(0, { duration: 400, easing: Easing.out(Easing.quad) });
      }}
      onPress={onTouch}
      style={{ position: "absolute", left: at.x - S / 2, top: at.y - S / 2, width: S, height: S }}
    >
      <Animated.View style={[fill, ring]}>
        <Svg width={S} height={S}>
          <Circle cx={95} cy={95} r={90} stroke={L.goldPale} strokeWidth={1.4} fill="none" />
        </Svg>
      </Animated.View>
      <Animated.View style={[fill, rays]}>
        <Svg width={S} height={S}>
          <Path d={`${star}Z`} fill={L.goldPale} opacity={0.55} />
        </Svg>
      </Animated.View>
      <Animated.View style={[fill, core]}>
        <Svg width={S} height={S}>
          <Defs>
            <RadialGradient id="gift-l" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={L.star} stopOpacity={1} />
              <Stop offset="0.1" stopColor={L.goldPale} stopOpacity={0.95} />
              <Stop offset="0.28" stopColor={L.gold} stopOpacity={0.4} />
              <Stop offset="1" stopColor={L.goldDeep} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={95} cy={95} r={95} fill="url(#gift-l)" />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

export function Opening({ gift, w, h, cam, lit, tilt, still, rising, onWritten, onUp }: { gift: Gift; w: number; h: number; cam: SharedValue<number>; lit: SharedValue<number>; tilt: Tilt; still: boolean; rising: boolean; onWritten: () => void; onUp: () => void }) {
  const insets = useSafeAreaInsets();
  const ink = useMemo(() => gift.nameInk ?? round(), [gift.nameInk]);
  const [touched, setTouched] = useState(false);
  const [written, setWritten] = useState(false);
  const p = useSharedValue(0);
  const wide = Math.min(w * 0.56, (h * 0.3 * ink.w) / ink.h);
  const tall = (wide * ink.h) / ink.w;
  const box = { x: (w - wide) / 2, y: Math.max(insets.top + space(3), h * 0.29 - tall / 2), w: wide, h: tall };
  const from = { x: w / 2, y: h * 0.36 };
  const count = still ? 0 : ink.p.length / 2;
  const touch = () => {
    if (touched) return;
    setTouched(true);
    haptics.hold();
    p.value = withTiming(1, { duration: still ? 0 : WRITE_MS, easing: Easing.linear });
    lit.value = withDelay(still ? 0 : 350, withTiming(1, { duration: still ? 0 : 2600, easing: Easing.inOut(Easing.cubic) }));
  };
  useEffect(() => {
    if (!touched) return;
    /* A few light taps while the sparks fly, and one as the name is whole. */
    const ids = still ? [] : [420, 900, 1500, 2100, 2600].map((ms) => setTimeout(() => haptics.select(), ms));
    ids.push(
      setTimeout(
        () => {
          setWritten(true);
          onWritten();
          if (!still) haptics.hold();
        },
        still ? 0 : WRITE_MS,
      ),
    );
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [touched, still]);
  const lean = useAnimatedStyle(() => ({ transform: [{ translateX: tilt.x.value * 10 }, { translateY: tilt.y.value * 10 }] }));
  const words = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - cam.value * 7) }));
  const name = gift.nameArabic ?? gift.name;
  return (
    <View testID="gift-opening" pointerEvents={rising ? "none" : "box-none"} style={{ position: "absolute", left: 0, top: 0, width: w, height: h }}>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: w, height: h }, lean]}>
        {touched ? <Solid ink={ink} name={name} box={box} p={p} cam={cam} still={still} /> : null}
        {touched ? Array.from({ length: count }, (_, k) => <Spark key={k} k={k} count={count} from={from} to={{ x: box.x + (ink.p[k * 2] / ink.w) * wide, y: box.y + (ink.p[k * 2 + 1] / ink.h) * tall }} p={p} cam={cam} w={w} h={h} />) : null}
      </Animated.View>
      <Light at={from} touched={touched} still={still} onTouch={touch} />
      {touched ? null : (
        <View pointerEvents="none" style={{ position: "absolute", left: MARGIN, right: MARGIN, top: from.y + 104, gap: space(0.5) }}>
          <Letters at={700} still={still} text="Assalamu alaikum" style={{ fontFamily: FONTS.arabicRegular, fontSize: 32, lineHeight: 46, color: GIFT_SKY.ink.night }} />
          <Arrive at={2300} still={still}>
            <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 22, color: GIFT_SKY.ink.soft, textAlign: "center" }}>
              Touch the light
            </Text>
          </Arrive>
        </View>
      )}
      {written ? (
        <Animated.View pointerEvents="box-none" style={[{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }, words]}>
          <View pointerEvents="none" style={{ position: "absolute", left: MARGIN, right: MARGIN, top: box.y + tall + space(1.5) }}>
            <Letters still={still} text={gift.name} style={{ fontFamily: FONTS.arabicRegular, fontSize: 58, lineHeight: 78, color: GIFT_SKY.ink.night }} />
            <Letters by="word" at={1100} still={still} text="I made something for you." style={{ fontFamily: FONTS.arabicRegular, fontSize: 21, lineHeight: 31, color: GIFT_SKY.ink.soft }} />
          </View>
          <View style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + space(3), gap: space(1) }}>
            <Arrive at={2300} still={still}>
              <Gilt label="Look up" onPress={onUp} />
            </Arrive>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}
