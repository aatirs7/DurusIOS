import { memo, useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { haptics } from "@/lib/haptics";
import type { Gift } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { GIFT_GARDEN as G } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { approach, castleFront, mist, post, POSTS, views, type Box, type OnDoor, type Post } from "./art/castle";
import { avenue, border, canopy, grove, heavens, lawn, loose, skyline, vista, wing } from "./art/garden";
import { rnd } from "./art/sky";
import { FAR_LOG, pace } from "./art/walk";
import { Arrive } from "./parts";
import { Words } from "./Words";
import type { Tilt } from "./World";

/*
  Where her welcome begins (owner, 27 Dec): a pink garden full of flowers,
  painted as deep as the themes, with a few big words in its sky. They are
  the giver's own words, said to her. A touch turns to the next words,
  and the last one takes her up the path, past the trees, to the castle at
  the end of it, until she stands at its door (art/castle).
*/
export const WALK_MS = 6400;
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

/* Birds far off, crossing the sky together now and then. */
function Bird({ k, w, y, go }: { k: number; w: number; y: number; go: SharedValue<number> }) {
  const s = [22, 16, 14, 18, 12][k % 5];
  const st = useAnimatedStyle(() => {
    const q = go.value * 1.35 - k * 0.022;
    const beat = 0.62 + 0.38 * Math.sin(go.value * 190 + k * 1.7);
    return { opacity: Math.max(0, Math.min(0.75, q * 14, (1.12 - q) * 8)), transform: [{ translateX: -40 + q * (w + 80) }, { translateY: y + 44 - q * 30 + ((k * 7) % 5) * 5 - k * 3 }, { scaleY: beat }] };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: s, height: s * 0.5 }, st]}>
      <SvgXml xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 10"><path d="M0 3Q5 -1 10 7Q15 -1 20 3Q14 2 10 10Q6 2 0 3z" fill="${G.inkSoft}"/></svg>`} width={s} height={s * 0.5} />
    </Animated.View>
  );
}

/* The garden round the edges of the sunrise: blossom above, her flowers below, petals on the air and a few birds. The middle is left to the words. */
export function DawnFrame({ w, h, birds, tilt, still }: { w: number; h: number; /* How far down the birds cross: below the words. */ birds: number; tilt: Tilt; still: boolean }) {
  const xml = useMemo(() => ({ cl: wrap(w, h, canopy("l", w)), cr: wrap(w, h, canopy("r", w)), bl: wrap(w, h, border("l", w, h)), br: wrap(w, h, border("r", w, h)) }), [w, h]);
  const part = useSharedValue(0);
  const go = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    go.value = withRepeat(withTiming(1, { duration: 17_000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(go);
  }, [go, still]);
  const all = { w, h, part, tilt };
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      {still ? null : [0, 1, 2, 3, 4].map((k) => <Bird key={k} k={k} w={w} y={birds} go={go} />)}
      <Layer {...all} xml={xml.cl} top={-h * 0.035} lean={11} />
      <Layer {...all} xml={xml.cr} top={-h * 0.035} lean={11} />
      <Petals w={w} h={h} still={still} />
      <Layer {...all} xml={xml.bl} top={h * 0.085} lean={18} />
      <Layer {...all} xml={xml.br} top={h * 0.085} lean={18} />
    </View>
  );
}

/* ---------- The walk to the castle ---------- */

/*
  `z` is how many times larger the castle looks than from where she began.
  Everything grows about the point the path runs to: what stands on the
  ground with the castle as much as it does, what is nearer sooner.
*/
type Walk = { w: number; h: number; z: SharedValue<number>; tilt: Tilt };

/* The part of the screen each drawing covers, from this far down to that: no more is kept in memory than is painted. */
type Band = readonly [number, number];
const BANDS = { sky: [0, 1], ground: [0.55, 1], grove: [0.4, 0.92], bough: [0, 0.32], border: [0.55, 1] } as const satisfies Record<string, Band>;
const cut = (w: number, h: number, [a, b]: Band, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h * (b - a)}" viewBox="0 ${h * a} ${w} ${h * (b - a)}">${body}</svg>`;

/* One drawing across the screen, grown by a power of the way walked. */
const Grown = memo(function Grown({ w, h, z, tilt, xml, band, lean, power, from, gone }: Walk & { xml: string; band: Band; lean: number; power: number; /* It comes into view as it reaches this size. */ from?: number; /* It has left the screen by then, and is not drawn. */ gone?: number }) {
  const { fx, fy } = useMemo(() => approach(w, h), [w, h]);
  const top = h * band[0];
  const tall = h * (band[1] - band[0]);
  const cy = top + tall / 2;
  const st = useAnimatedStyle(() => {
    const q = from ? z.value / from : Math.pow(z.value, power);
    const still = 1 / z.value;
    /* A little over, so leaning never shows an edge. */
    const k = q * 1.02;
    return {
      opacity: from ? Math.max(0, Math.min(1, (q - 1) / 0.5)) : gone && z.value > gone ? 0 : 1,
      transform: [{ translateX: (fx - w / 2) * (1 - k) + tilt.x.value * lean * still }, { translateY: (fy - cy) * (1 - k) + tilt.y.value * lean * 0.6 * still }, { scale: k }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top, width: w, height: tall }, st]}>
      <SvgXml xml={xml} width={w} height={tall} />
    </Animated.View>
  );
});

/* A tree or a cushion of flowers by the path: small by the castle, then beside her, then behind. */
const POST = 200;
const Passed = memo(function Passed({ p, xml, w, h, z }: Omit<Walk, "tilt"> & { p: Post; xml: string }) {
  const { s0, fx, fy } = useMemo(() => approach(w, h), [w, h]);
  const unit = (s0 * w) / 2;
  const below = skyline(h) + 3 * Math.min(w / 393, h / 760) - fy;
  const foot = POST * (p.kind < 2 ? 0.97 : 0.95);
  const { d, side, x, tall } = p;
  const st = useAnimatedStyle(() => {
    const a = pace(d, z.value);
    const s = (tall * unit * a * 1.25) / POST;
    return {
      opacity: a ? Math.max(0, Math.min(1, (z.value - 1) / 0.5, (6 - s) / 1.5)) : 0,
      transform: [{ translateX: fx + side * x * unit * a - POST / 2 }, { translateY: fy + below * a - foot }, { scale: Math.max(0.01, Math.min(6, s)) }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: POST, height: POST, transformOrigin: [POST / 2, foot, 0] }, st]}>
      <SvgXml xml={xml} width={POST} height={POST} />
    </Animated.View>
  );
});

/* Behind the castle: the sky, and the ground, drawn afresh as she goes so it is always near and sharp. */
export function GardenBack({ w, h, z, tilt, near }: Walk & { near: boolean }) {
  const cam = useMemo(() => approach(w, h), [w, h]);
  const xml = useMemo(() => ({ sky: cut(w, h, BANDS.sky, heavens(w, h)), lawn: cut(w, h, BANDS.ground, lawn(w, h)) }), [w, h]);
  const road = useMemo(() => (near ? cut(w, h, BANDS.ground, avenue(w, h, cam)) : ""), [cam, h, near, w]);
  const all = { w, h, z, tilt };
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden", backgroundColor: G.skyTop }]}>
      <Grown {...all} xml={xml.sky} band={BANDS.sky} lean={3} power={0.04} />
      <Grown {...all} xml={xml.lawn} band={BANDS.ground} lean={3} power={1} />
      {road ? [1, 2].map((k) => <Grown key={k} {...all} xml={road} band={BANDS.ground} lean={3} power={1} from={Math.exp(k * FAR_LOG)} />) : null}
    </View>
  );
}

/* One drawing of the castle in the door's own space, at `sharp` of its full size. */
function Picture({ xml, box, sharp }: { xml: string; box: Box; sharp: number }) {
  const pw = box.w * sharp;
  const ph = box.h * sharp;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: box.x + box.w / 2 - pw / 2, top: box.y + box.h / 2 - ph / 2, width: pw, height: ph, transform: [{ scale: 1 / sharp }] }}>
      <SvgXml xml={xml} width={pw} height={ph} />
    </View>
  );
}

/* The castle round the door: the whole of it for far off, and the front of it, sharper, for near. */
export function Castle({ w, h, z, looks, name, near }: Omit<Walk, "tilt"> & { looks: Parameters<typeof castleFront>[2]; name?: OnDoor; near: boolean }) {
  const { s0 } = useMemo(() => approach(w, h), [w, h]);
  const v = useMemo(() => views(w, h), [w, h]);
  const xml = useMemo(() => {
    const front = castleFront(w, h, looks, name);
    const part = (b: Box) => `<svg xmlns="http://www.w3.org/2000/svg" width="${b.w}" height="${b.h}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}">${front}</svg>`;
    return { all: part(v.all), near: part(v.near) };
  }, [h, looks, name, v, w]);
  const st = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (z.value * s0 - 0.09) / 0.06)) }));
  return (
    <>
      <Picture xml={xml.all} box={v.all} sharp={0.18} />
      {near ? (
        <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: w, height: h }, st]}>
          <Picture xml={xml.near} box={v.near} sharp={0.4} />
        </Animated.View>
      ) : null}
    </>
  );
}

/* One page of words, which fades as a whole when it is left. Each page has its own fade, so the one before can never blink back (owner, 27 Dec: "there's like a flash"). */
function Page({ leaving, children }: { leaving: boolean; children: ReactNode }) {
  const v = useSharedValue(1);
  useEffect(() => {
    if (leaving) v.value = withTiming(0, { duration: TURN_MS - 40, easing: Easing.out(Easing.quad) });
  }, [leaving, v]);
  const st = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={st}>{children}</Animated.View>;
}

/* In front of the castle: the trees she passes, the nearest flowers, and the words. */
export function Garden({ gift, tilt, w, h, z, walk, near, still, onNear, onWalk, onDoor }: Walk & { gift: Gift; /* The way walked, 0 to 1. */ walk: SharedValue<number>; near: boolean; still: boolean; /* The rest of the way can be drawn now. */ onNear: () => void; onWalk: () => void; /* She has reached the door. */ onDoor: () => void }) {
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const [turning, setTurning] = useState(false);
  const next = () => {
    if (turning) return;
    haptics.select();
    if (still) return page === 0 ? setPage(1) : onDoor();
    setTurning(true);
    if (page === 1) onWalk();
  };
  /* By the clock rather than an animation's end, so she can never be left waiting. */
  useEffect(() => {
    if (!turning) return;
    const id = setTimeout(
      () => {
        if (page === 1) return onDoor();
        setPage(1);
        setTurning(false);
      },
      page === 1 ? WALK_MS + 150 : TURN_MS,
    );
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turning, page]);
  /* The larger drawings wait until the first words are up, so the garden itself comes at once. */
  useEffect(() => {
    if (still) return;
    if (page === 1) return onNear();
    const id = setTimeout(onNear, 2400);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, still]);
  const xml = useMemo(() => ({ mist: wrap(w, h, mist(w, h)), gl: cut(w, h, BANDS.grove, grove("l", w, h)), gr: cut(w, h, BANDS.grove, grove("r", w, h)), cl: cut(w, h, BANDS.bough, canopy("l", w)), cr: cut(w, h, BANDS.bough, canopy("r", w)), bl: cut(w, h, BANDS.border, border("l", w, h)), br: cut(w, h, BANDS.border, border("r", w, h)) }), [w, h]);
  const posts = useMemo(() => (near ? ([0, 1, 2, 3] as const).map((k) => wrap(POST, POST, post(k, POST))) : null), [near]);
  const haze = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - (z.value - 1) / 2) }));
  const wings = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - walk.value * 6) }));
  const petals = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (0.92 - walk.value) * 6)) }));
  const all = { w, h, z, tilt };
  const big = { fontFamily: FONTS.uiMedium, color: G.ink, letterSpacing: -0.5 };
  return (
    <View testID="gift-garden" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, haze]}>
        <SvgXml xml={xml.mist} width={w} height={h} />
      </Animated.View>
      {posts ? POSTS.map((p, k) => <Passed key={k} p={p} xml={posts[p.kind]} w={w} h={h} z={z} />) : null}
      <Grown {...all} xml={xml.gl} band={BANDS.grove} lean={8} power={1.6} gone={6} />
      <Grown {...all} xml={xml.gr} band={BANDS.grove} lean={8} power={1.6} gone={6} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, petals]}>
        <Petals w={w} h={h} still={still} />
      </Animated.View>
      {still ? null : (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, wings]}>
          {[0, 1, 2].map((k) => (
            <Butterfly key={k} k={k} w={w} h={h} />
          ))}
        </Animated.View>
      )}
      <Grown {...all} xml={xml.cl} band={BANDS.bough} lean={13} power={1.3} gone={5} />
      <Grown {...all} xml={xml.cr} band={BANDS.bough} lean={13} power={1.3} gone={5} />
      <Grown {...all} xml={xml.bl} band={BANDS.border} lean={20} power={2.2} gone={3} />
      <Grown {...all} xml={xml.br} band={BANDS.border} lean={20} power={2.2} gone={3} />
      <Pressable accessibilityRole="button" accessibilityLabel="Next" onPress={next} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={{ position: "absolute", left: MARGIN, right: MARGIN, top: Math.max(insets.top + space(6), h * 0.17), height: h * 0.34, justifyContent: "center" }}>
        <Page key={page} leaving={turning}>
          {page === 0 ? (
            <View style={{ gap: space(1) }}>
              <Words at={400} still={still} text="Assalamu alaikum," style={[big, { fontSize: 32, lineHeight: 42 }]} />
              <Words at={900} still={still} text={gift.name} style={[big, { fontSize: 88, lineHeight: 104, letterSpacing: -3 }]} />
            </View>
          ) : (
            <View style={{ gap: space(2) }}>
              <Words at={100} still={still} text={"I built this\nfor you."} style={[big, { fontSize: 50, lineHeight: 58, letterSpacing: -1.5 }]} />
              <Words at={800} still={still} text={"You're the only one on earth\nwho has ever seen this :)"} style={[big, { fontSize: 25, lineHeight: 34, color: G.inkSoft }]} />
            </View>
          )}
          <Arrive at={1700} still={still} style={{ marginTop: h < 700 ? space(1) : space(3) }}>
            <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: FONTS.uiMedium, fontSize: 17, lineHeight: 24, color: G.inkSoft, textAlign: "center" }}>
              {page === 0 ? "Tap to continue" : "Tap to walk to the castle"}
            </Text>
          </Arrive>
        </Page>
      </View>
    </View>
  );
}
