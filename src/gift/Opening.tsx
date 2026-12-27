import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";

import { haptics } from "@/lib/haptics";
import type { Gift, NameInk } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { GIFT_SKY } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { approach } from "./art/castle";
import { plan } from "./art/door";
import { rnd } from "./art/sky";
import { Door, Evening, Glint } from "./Door";
import { Castle, Garden, GardenBack, WALK_MS } from "./Garden";
import { Arrive, Gilt } from "./parts";
import { Words } from "./Words";
import type { Tilt } from "./World";

/*
  The first thing she sees (owner, 27 Dec): a pink garden with a few big
  words (Garden). The path takes her to the castle at the end of it, whose
  door was made for her, with an enamel of each of her places and her name in
  gold across the middle, and no words but the one to open it. She touches
  it: her name comes off the velvet in
  sparks, the leaves turn, and beyond them her places stand lit on one shore
  with lanterns going up, while the sparks write her name in the sky. "Step
  inside" takes her through, into the garden with her places in it (Windows).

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

function Spark({ k, count, from, to, p, cam, w }: { k: number; count: number; from: Spot; to: Spot; p: SharedValue<number>; cam: SharedValue<number>; w: number }) {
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
  const { x: fx, y: fy } = from;
  const { x: tx, y: ty } = to;
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (p.value - late) / 0.62));
    const e = q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q);
    const n = 1 - e;
    const x = n * n * n * fx + 3 * n * n * e * ax + 3 * n * e * e * bx + e * e * e * tx;
    const y = n * n * n * fy + 3 * n * n * e * ay + 3 * n * e * e * by + e * e * e * ty;
    const u = cam.value;
    const lit = p.value <= 0 ? 0 : Math.min(1, q * 8);
    /* Once the name is whole its sparks rest inside it, faint. */
    const rest = 1 - 0.7 * Math.max(0, Math.min(1, (p.value - 0.9) / 0.1));
    return {
      opacity: lit * (u > 0 ? Math.max(0, 1 - u * 1.5) : rest),
      transform: [{ translateX: x }, { translateY: y }, { scale: 1 + (1 - e) * 0.9 * Math.sin(q * 3.1416) }],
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

export function Opening({ gift, w, h, cam, lit, tilt, still, leaving, onIn }: { gift: Gift; w: number; h: number; cam: SharedValue<number>; lit: SharedValue<number>; tilt: Tilt; still: boolean; leaving: boolean; onIn: () => void }) {
  const insets = useSafeAreaInsets();
  const ink = useMemo(() => gift.nameInk ?? round(), [gift.nameInk]);
  const looks = useMemo(() => (gift.places ?? []).map((x) => x.look), [gift.places]);
  /* The door stands in the castle from the start, small and far off, so it is drawn long before she reaches it. */
  const [atDoor, setAtDoor] = useState(false);
  const [near, setNear] = useState(false);
  const [touched, setTouched] = useState(false);
  const [written, setWritten] = useState(false);
  const p = useSharedValue(0);
  const open = useSharedValue(0);
  const d = plan(w, h);
  /* The way from the garden to the door, 0 to 1, and how many times larger the castle looks by then. */
  const walk = useSharedValue(still ? 1 : 0);
  const way = useMemo(() => approach(w, h), [w, h]);
  const { s0, fx, fy } = way;
  const far = Math.log(way.zoom);
  const z = useDerivedValue(() => Math.exp(far * walk.value));
  /* A little rise and fall, as in walking, gone at both ends. */
  const step = useAnimatedStyle(() => ({ transform: [{ translateY: Math.sin(walk.value * 44) * 2.6 * Math.sin(walk.value * 3.1416) }] }));
  const castle = useAnimatedStyle(() => {
    const q = walk.value >= 1 ? 1 : z.value * s0;
    const lean = 1 / z.value;
    const on = walk.value >= 1 ? 0 : 1;
    return { transform: [{ translateX: (fx - w / 2) * (1 - q) + on * tilt.x.value * 3 * lean }, { translateY: (fy - h / 2) * (1 - q) + on * tilt.y.value * 1.8 * lean }, { scale: q }] };
  });
  const real = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (z.value * s0 - 0.32) / 0.12)) }));
  const fit = (cx: number, cy: number, most: number, high: number): Box => {
    const bw = Math.min(most, (high * ink.w) / ink.h);
    const bh = (bw * ink.h) / ink.w;
    return { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh };
  };
  /* On the velvet of the door, and then in the sky beyond it. */
  const gate = fit(w / 2, d.mid * d.u, w * 0.5, 124 * d.f * d.u);
  const { x: gx, y: gy, w: gw, h: gh } = gate;
  const onDoor = useMemo(() => ({ x: gx, y: gy, w: gw, h: gh, d: ink.d, of: ink.w }), [gx, gy, gw, gh, ink]);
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
          if (!still) haptics.hold();
        },
        still ? 0 : WRITE_MS,
      ),
    );
    return () => ids.forEach(clearTimeout);
  }, [touched, still]);
  const lean = useAnimatedStyle(() => ({ transform: [{ translateX: tilt.x.value * 10 }, { translateY: tilt.y.value * 10 }] }));
  const words = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - cam.value * 7) }));
  const lift = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - p.value * 9) }));
  const name = gift.nameArabic ?? gift.name;
  const full = { position: "absolute" as const, left: 0, top: 0, width: w, height: h };
  return (
    <View testID="gift-opening" pointerEvents={leaving ? "none" : "box-none"} style={full}>
      <Evening w={w} h={h} cam={cam} lit={lit} still={still} />
      {atDoor ? null : (
        <Animated.View pointerEvents="none" style={[full, step]}>
          <GardenBack w={w} h={h} z={z} tilt={tilt} near={near} />
        </Animated.View>
      )}
      <Animated.View pointerEvents="none" style={[full, step]}>
        <Animated.View style={[full, castle]}>
          {atDoor ? null : <Castle w={w} h={h} z={z} looks={looks} name={onDoor} near={near} />}
          <Animated.View style={[full, real]}>
            <Door w={w} h={h} looks={looks} open={open} cam={cam} still={still} />
            {/* The name in gold inlay; it comes off the door in sparks. */}
            <Animated.View style={[full, lift]}>
              <Name ink={ink} name={name} box={gate} still={still} id="gate" />
              {still || touched || !atDoor ? null : Array.from({ length: glints }, (_, k) => <Glint key={k} k={k} of={glints} size={26} {...at(gate, Math.floor(((k * 0.381 + 0.1) % 1) * (ink.p.length / 2)))} />)}
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[full, lean]}>
        {touched ? <Solid ink={ink} name={name} box={box} p={p} cam={cam} still={still} /> : null}
        {touched ? Array.from({ length: count }, (_, k) => <Spark key={k} k={k} count={count} from={at(gate, k)} to={at(box, k)} p={p} cam={cam} w={w} />) : null}
      </Animated.View>
      {atDoor && !touched ? (
        <>
          <Pressable accessible={false} testID="gift-door-touch" onPress={touch} style={full} />
          <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: d.kick * d.u, height: (d.foot - d.kick) * d.u, justifyContent: "center" }}>
            <Arrive at={200} still={still}>
              <Gilt solid label="Tap to open" onPress={touch} />
            </Arrive>
          </View>
        </>
      ) : null}
      {written ? (
        <Animated.View pointerEvents="box-none" style={[full, words]}>
          <View pointerEvents="none" style={{ position: "absolute", left: MARGIN + space(1.5), right: MARGIN + space(1.5), top: box.y + box.h + space(1) }}>
            <Words still={still} text={gift.name} style={{ fontFamily: FONTS.uiMedium, fontSize: 50, lineHeight: 64, letterSpacing: -1, color: GIFT_SKY.ink.night }} />
            <Words at={600} still={still} text="I put all of your places on one shore, and lit them for you." style={{ fontFamily: FONTS.uiMedium, fontSize: 22, lineHeight: 31, color: GIFT_SKY.ink.night }} />
          </View>
          <View style={{ position: "absolute", left: 0, right: 0, bottom: Math.max(insets.bottom + space(1), h - d.foot * d.u + space(2)), gap: space(1) }}>
            <Arrive at={1600} still={still}>
              <Gilt label="Step inside" onPress={onIn} />
            </Arrive>
          </View>
        </Animated.View>
      ) : null}
      {atDoor ? null : (
        <Animated.View style={[full, step]}>
          <Garden
            gift={gift}
            tilt={tilt}
            w={w}
            h={h}
            z={z}
            walk={walk}
            near={near}
            still={still}
            onNear={() => setNear(true)}
            onWalk={() => {
              walk.value = withDelay(200, withTiming(1, { duration: WALK_MS - 200, easing: Easing.inOut(Easing.sin) }));
            }}
            onDoor={() => {
              walk.value = 1;
              if (!still) haptics.select();
              setAtDoor(true);
            }}
          />
        </Animated.View>
      )}
    </View>
  );
}
