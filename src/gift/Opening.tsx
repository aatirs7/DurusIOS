import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";

import { haptics } from "@/lib/haptics";
import type { Gift, NameInk } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { GIFT_DOOR, GIFT_SKY } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { plan } from "./art/door";
import { rnd } from "./art/sky";
import { Door, Evening, Glint } from "./Door";
import { Letters } from "./Letters";
import { Arrive, Gilt } from "./parts";
import type { Tilt } from "./World";

/*
  The first thing she sees (owner, 27 Dec: it was empty, and not about her):
  a door made for her, with an enamel of each of her places and her name in
  gold across the middle. She touches her name: it comes off the velvet in
  sparks, the leaves turn, and beyond them her places stand lit on one shore
  with lanterns going up, while the sparks write her name in the sky. "Look
  up", by the button or by raising the phone, lets go of the name: its
  sparks fall past as the camera climbs and the doorway drops away.

  The name's shape comes from the server with the gift (state/extras,
  nameInk). Without it the sparks open into a ring round the written name.
*/
const L = GIFT_SKY.light;
const TINTS = [L.star, L.warm, L.goldPale, L.star, L.blush, L.cool];
export const WRITE_MS = 3700;

const round = (): NameInk => {
  const p: number[] = [];
  for (let i = 0; i < 110; i++) p.push(500 + 480 * Math.cos((i / 110) * 6.2832), 575 + 480 * Math.sin((i / 110) * 6.2832));
  return { w: 1000, h: 1151, d: "", p };
};

type Spot = { x: number; y: number };
type Box = Spot & { w: number; h: number };

function Spark({ k, count, from, to, p, cam, w, h }: { k: number; count: number; from: Spot; to: Spot; p: SharedValue<number>; cam: SharedValue<number>; w: number; h: number }) {
  const size = 2 + rnd(k + 5) * 2.4;
  const angle = rnd(k + 40) * 6.2832;
  const reach = w * (0.16 + rnd(k + 90) * 0.34);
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

/* The name in gold. */
function Name({ ink, name, box, still, id }: { ink: NameInk; name: string; box: Box; still: boolean; id: string }) {
  const b = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    b.value = withRepeat(withTiming(1, { duration: 2300, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(b);
  }, [b, still]);
  const glow = useAnimatedStyle(() => ({ opacity: 0.45 + 0.55 * b.value }));
  const g = box.w * 1.5;
  return (
    <>
      <Animated.View style={[{ position: "absolute", left: box.x + box.w / 2 - g / 2, top: box.y + box.h / 2 - g / 2, width: g, height: g }, glow]}>
        <Glow id={`gift-g-${id}`} size={g} />
      </Animated.View>
      <View accessible accessibilityLabel={name} style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, alignItems: "center", justifyContent: "center" }}>
        <Gold ink={ink} name={name} box={box} id={id} />
      </View>
    </>
  );
}

function Glow({ id, size }: { id: string; size: number }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={L.gold} stopOpacity={0.42} />
          <Stop offset="0.5" stopColor={L.goldDeep} stopOpacity={0.14} />
          <Stop offset="1" stopColor={L.goldDeep} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

function Gold({ ink, name, box, id }: { ink: NameInk; name: string; box: Box; id: string }) {
  return ink.d ? (
    <Svg width={box.w} height={box.h} viewBox={`0 0 ${ink.w} ${ink.h}`}>
      <Defs>
        <LinearGradient id={`gift-n-${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={L.star} />
          <Stop offset="0.45" stopColor={L.goldPale} />
          <Stop offset="0.75" stopColor={L.gold} />
          <Stop offset="1" stopColor={L.goldPale} />
        </LinearGradient>
      </Defs>
      <Path d={ink.d} fill={`url(#gift-n-${id})`} />
    </Svg>
  ) : (
    <Text allowFontScaling={false} style={{ fontFamily: FONTS.arabicBold, fontSize: box.w * 0.4, color: L.goldPale }}>
      {name}
    </Text>
  );
}

/* The name, filled in once the sparks are home, with a soft gold light behind it that breathes. */
function Solid({ ink, name, box, p, cam, still }: { ink: NameInk; name: string; box: Box; p: SharedValue<number>; cam: SharedValue<number>; still: boolean }) {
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
        <Glow id="gift-n-glow" size={g} />
      </Animated.View>
      <Animated.View accessible accessibilityLabel={name} style={[{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, alignItems: "center", justifyContent: "center" }, body]}>
        <Gold ink={ink} name={name} box={box} id="sky" />
      </Animated.View>
    </>
  );
}

export function Opening({ gift, w, h, cam, lit, tilt, still, rising, onWritten, onUp }: { gift: Gift; w: number; h: number; cam: SharedValue<number>; lit: SharedValue<number>; tilt: Tilt; still: boolean; rising: boolean; onWritten: () => void; onUp: () => void }) {
  const insets = useSafeAreaInsets();
  const ink = useMemo(() => gift.nameInk ?? round(), [gift.nameInk]);
  const looks = useMemo(() => (gift.places ?? []).map((x) => x.look), [gift.places]);
  const [touched, setTouched] = useState(false);
  const [written, setWritten] = useState(false);
  const p = useSharedValue(0);
  const open = useSharedValue(0);
  const d = plan(w, h);
  const fit = (cx: number, cy: number, most: number, high: number): Box => {
    const bw = Math.min(most, (high * ink.w) / ink.h);
    const bh = (bw * ink.h) / ink.w;
    return { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh };
  };
  /* On the velvet of the door, and then in the sky beyond it. */
  const gate = fit(w / 2, d.mid * d.u, w * 0.5, 124 * d.f * d.u);
  const box = fit(w / 2, h * 0.31, w * 0.5, h * 0.25);
  const at = (b: Box, k: number): Spot => ({ x: b.x + (ink.p[k * 2] / ink.w) * b.w, y: b.y + (ink.p[k * 2 + 1] / ink.h) * b.h });
  const count = still ? 0 : ink.p.length / 2;
  const glints = Math.min(6, ink.p.length / 2);
  const touch = () => {
    if (touched) return;
    setTouched(true);
    haptics.hold();
    p.value = withTiming(1, { duration: still ? 0 : WRITE_MS, easing: Easing.linear });
    open.value = withDelay(still ? 0 : 650, withTiming(1, { duration: still ? 0 : 2500, easing: Easing.inOut(Easing.cubic) }));
    lit.value = withDelay(still ? 0 : 900, withTiming(1, { duration: still ? 0 : 2900, easing: Easing.inOut(Easing.cubic) }));
  };
  useEffect(() => {
    if (!touched) return;
    /* A few light taps while the sparks fly and the leaves turn, and one as the name is whole. */
    const ids = still ? [] : [420, 900, 1500, 2100, 2700, 3300].map((ms) => setTimeout(() => haptics.select(), ms));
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
  const lift = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - p.value * 9) }));
  const name = gift.nameArabic ?? gift.name;
  const by = gift.note.sign;
  const full = { position: "absolute" as const, left: 0, top: 0, width: w, height: h };
  return (
    <View testID="gift-opening" pointerEvents={rising ? "none" : "box-none"} style={full}>
      <Evening w={w} h={h} cam={cam} lit={lit} still={still} />
      <Door w={w} h={h} looks={looks} open={open} cam={cam} shut={!touched} still={still} />
      {/* The door's own words and the name in gold inlay; the name comes off it in sparks. */}
      <Animated.View pointerEvents="none" style={[full, lift]}>
        <Name ink={ink} name={name} box={gate} still={still} id="gate" />
        {still || touched ? null : Array.from({ length: glints }, (_, k) => <Glint key={k} k={k} of={glints} size={26} {...at(gate, Math.floor(((k * 0.381 + 0.1) % 1) * (ink.p.length / 2)))} />)}
        <View style={{ position: "absolute", left: MARGIN + space(1.5), right: MARGIN + space(1.5), top: d.kick * d.u, height: (d.foot - d.kick) * d.u, justifyContent: "center", gap: space(0.5) }}>
          <Letters way="engrave" at={500} ms={2300} still={still} text={`Assalamu alaikum, ${gift.name}`} style={{ fontFamily: FONTS.arabicRegular, fontSize: 25, lineHeight: 36, color: GIFT_DOOR.goldPale }} />
          {[by ? `${by} built this door for you.` : "This door was built for you.", "No one else has one."].map((line, k) => (
            <Letters key={line} way="engrave" by="word" at={1900 + k * 800} ms={1100} still={still} text={line} style={{ fontFamily: FONTS.arabicRegular, fontSize: 16, lineHeight: 23, color: GIFT_DOOR.rosePale }} />
          ))}
          <Arrive at={3300} still={still}>
            <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: FONTS.uiMedium, fontSize: 14, lineHeight: 20, color: GIFT_DOOR.gold, textAlign: "center" }}>
              Touch your name
            </Text>
          </Arrive>
        </View>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[full, lean]}>
        {touched ? <Solid ink={ink} name={name} box={box} p={p} cam={cam} still={still} /> : null}
        {touched ? Array.from({ length: count }, (_, k) => <Spark key={k} k={k} count={count} from={at(gate, k)} to={at(box, k)} p={p} cam={cam} w={w} h={h} />) : null}
      </Animated.View>
      {touched ? null : <Pressable accessibilityRole="button" accessibilityLabel="Touch your name" onPress={touch} style={{ position: "absolute", left: w * 0.1, right: w * 0.1, top: (d.mid - 90 * d.f) * d.u, bottom: h - d.foot * d.u }} />}
      {written ? (
        <Animated.View pointerEvents="box-none" style={[full, words]}>
          <View pointerEvents="none" style={{ position: "absolute", left: MARGIN + space(1.5), right: MARGIN + space(1.5), top: box.y + box.h + space(1) }}>
            <Letters way="pen" ms={1100} still={still} text={gift.name} style={{ fontFamily: FONTS.arabicRegular, fontSize: 52, lineHeight: 70, color: GIFT_SKY.ink.night }} />
            <Letters way="pen" by="word" at={1100} ms={2200} still={still} text="I put all of your places on one shore, and lit them for you." style={{ fontFamily: FONTS.arabicRegular, fontSize: 20, lineHeight: 29, color: GIFT_SKY.ink.night }} />
          </View>
          <View style={{ position: "absolute", left: 0, right: 0, bottom: Math.max(insets.bottom + space(1), h - d.foot * d.u + space(2)), gap: space(1) }}>
            <Arrive at={3200} still={still}>
              <Gilt label="Look up" onPress={onUp} />
            </Arrive>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}
