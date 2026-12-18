import { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { Breath } from "@/components/Breath";
import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { FLAKES, GROUND_SKY, Snowflake, WINTER_ON } from "@/components/Winter";
import { Petal, Stem } from "@/onboarding/Quiet";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { SCENES } from "@/scenes";
import { Guard } from "@/scenes/Guard";
import { SceneGround } from "@/scenes/SceneGround";
import { isPrivateKey } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

/*
  Passing the memorization test (owner, 18 Dec: not a card; "a full screen
  fade in, like, congratulations, you memorized the X surah of the Quran, and
  then some cool effects. And base it off theme. Flower theme should have
  some flower elements, other themes should have their elements").

  The whole test fades to the theme's own ground and the words sit straight
  on it, arriving one after another: "You memorized", the surah's name in
  Arabic, very large, its name in English, one quiet line, and last the
  buttons at the foot.

  What moves is the theme's own:
  - Flower: its dawn sky, its meadow growing up from the bottom edge stem by
    stem, and its petals drifting down (snow, with Winter on). The same
    drawings as the ground behind the app (FlowerGround, src/onboarding).
  - Light and Dark: their breathing washes (Breath), and small motes of gold
    and lapis rising slowly through them; in Dark they glimmer as they go.
  Behind the name, in every theme, a soft light that swells and settles.

  Slow and quiet: about three seconds to arrive, then only the ambient
  drift. Everything eases to a stop, nothing passes its place (no springs:
  spec 7.4). There is no glass here, so fading is safe. Reduce Motion: one
  plain fade, flowers standing still, nothing drifting.
*/

const EASE = Easing.out(Easing.cubic);
/* When each line starts to arrive, in ms from the pass. */
const AT = { ground: 0, eyebrow: 500, name: 850, title: 1400, line: 1750, buttons: 2300 };

/* One line arriving: fades in and rises a little. */
function Arrive({ at, ms = 800, still, style, children }: { at: number; ms?: number; still: boolean; style?: object; children: ReactNode }) {
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    v.value = withDelay(at, withTiming(1, { duration: ms, easing: EASE }));
  }, [still, v, at, ms]);
  const st = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 14 }] }));
  return <Animated.View style={[style, st]}>{children}</Animated.View>;
}

/* The light behind the name: the theme's accent, swelling and settling. */
function Glow({ color, peak, size, still }: { color: string; peak: number; size: number; still: boolean }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    t.value = withDelay(AT.name, withRepeat(withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [still, t]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 0.92 + 0.12 * t.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", width: size, height: size, left: -size / 2, top: -size / 2 }, st]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="passGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={peak} />
            <Stop offset="0.55" stopColor={color} stopOpacity={peak * 0.4} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#passGlow)" />
      </Svg>
    </Animated.View>
  );
}

/* ---------- Flower: the meadow grows, petals fall ---------- */

const STEMS = 16;

/* One of the meadow's own flowers, standing; this lifts it out of the bottom edge in its turn. */
function Grown({ k, grow, w, h, still }: { k: number; grow: SharedValue<number>; w: number; h: number; still: boolean }) {
  /* Left to right in a loose order, each over about half the whole time. */
  const from = ((k * 5) % STEMS) / STEMS / 2;
  const drop = h * 0.3;
  const st = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (grow.value - from) * 2));
    const e = 1 - Math.pow(1 - p, 3);
    return { transform: [{ translateY: (1 - e) * drop }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>
      <Stem k={k} w={w} h={h} still short={0.5} snow={WINTER_ON} />
    </Animated.View>
  );
}

function FlowerScene({ w, h, still }: { w: number; h: number; still: boolean }) {
  const grow = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    grow.value = withDelay(300, withTiming(1, { duration: 2600, easing: Easing.linear }));
  }, [still, grow]);
  return (
    <>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="passSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={GROUND_SKY.top} />
            <Stop offset="0.55" stopColor={GROUND_SKY.mid} />
            <Stop offset="1" stopColor={GROUND_SKY.low} />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill="url(#passSky)" />
      </Svg>
      {still ? null : WINTER_ON ? Array.from({ length: FLAKES }, (_, k) => <Snowflake key={k} k={k} w={w} h={h} />) : Array.from({ length: 9 }, (_, k) => <Petal key={k} k={k} w={w} h={h} />)}
      {Array.from({ length: STEMS }, (_, k) => (
        <Grown key={k} k={k} grow={grow} w={w} h={h} still={still} />
      ))}
    </>
  );
}

/* ---------- Light and Dark: motes in the washes ---------- */

const MOTES = Array.from({ length: 16 }, (_, k) => ({
  x: 0.06 + ((k * 0.618034) % 1) * 0.88,
  y: 0.25 + ((k * 0.381966) % 1) * 0.75,
  size: 3 + ((k * 7) % 4),
  /* Journeys in one turn of the clock, and where in its journey it starts. */
  pace: 1 + (k % 3),
  phase: ((k * 0.2718) % 1),
  gold: k % 3 !== 1,
}));

function Mote({ k, t, w, h, color, glimmer, still }: { k: number; t: SharedValue<number>; w: number; h: number; color: string; glimmer: number; still: boolean }) {
  const m = MOTES[k];
  const { pace, phase, size } = m;
  const x0 = m.x * w;
  const y0 = m.y * h;
  const travel = h * 0.22;
  const hold = still ? 1 : 0;
  const st = useAnimatedStyle(() => {
    /* Reduce Motion: each rests where it is, half lit. */
    const p = hold === 1 ? 0.5 : (t.value * pace + phase) % 1;
    const shine = 1 - glimmer + glimmer * (0.5 + 0.5 * Math.sin(t.value * 6.283 * (4 + pace) + phase * 6.283));
    return {
      opacity: Math.sin(p * 3.1416) * 0.7 * shine,
      transform: [{ translateX: x0 + Math.sin(p * 6.283 + phase * 6.283) * 8 }, { translateY: y0 - p * travel }],
    };
  });
  return <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: size, height: size, borderRadius: size / 2, backgroundColor: color }, st]} />;
}

function WashScene({ w, h, still, dark, gold, blue }: { w: number; h: number; still: boolean; dark: boolean; gold: string; blue: string }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    t.value = withRepeat(withTiming(1, { duration: 26_000, easing: Easing.linear }), -1, false);
  }, [still, t]);
  return (
    <>
      <Breath calm />
      {MOTES.map((m, k) => (
        <Mote key={k} k={k} t={t} w={w} h={h} color={m.gold ? gold : blue} glimmer={dark ? 0.6 : 0} still={still} />
      ))}
    </>
  );
}

/* ---------- The moment ---------- */

export function PassMoment({
  eyebrow,
  arabic,
  name,
  line,
  action,
  onAction,
  later,
  onLater,
  bleed = 0,
  bottom = 0,
}: {
  /* "You memorized", or which part this was. */
  eyebrow: string;
  /* The surah's name in Arabic, and in English under it. */
  arabic: string;
  name: string;
  /* One quiet line under the name. */
  line: string;
  action: string;
  onAction: () => void;
  /* The quiet second way on, when there is one. */
  later?: string;
  onLater?: () => void;
  /* How far to reach past the test's sides, where the sheet around it has margins, and the room to leave under the buttons. */
  bleed?: number;
  bottom?: number;
}) {
  const theme = useTheme();
  const still = !!useReducedMotion();
  const { width: w, height: h } = useWindowDimensions();
  /* The one fade Reduce Motion keeps. */
  const veil = useSharedValue(0);
  useEffect(() => {
    veil.value = withTiming(1, { duration: still ? 300 : 900, easing: Easing.out(Easing.quad) });
  }, [still, veil]);
  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }));
  /* The buttons take no touch until they have begun to show. */
  const [ready, setReady] = useState(still);
  useEffect(() => {
    if (still) return;
    const id = setTimeout(() => setReady(true), AT.buttons);
    return () => clearTimeout(id);
  }, [still]);

  const flower = theme.key === "flower";
  const scene = isPrivateKey(theme.key) ? theme.key : null;
  const Celebrate = scene ? SCENES[scene].Celebrate : null;
  /* Cream light in the garden, where blue on the lavender sky would dull the name; the accent elsewhere. */
  const glow = flower || (scene && !theme.dark) ? theme.colors.surface : theme.colors.lapis;
  const peak = flower || (scene && !theme.dark) ? 0.85 : theme.dark ? 0.3 : 0.22;

  return (
    <Animated.View
      testID="pass-moment"
      accessibilityViewIsModal
      /* Over the whole sheet, past the test's own margins and the grabber above it. */
      style={[{ position: "absolute", top: -space(6), bottom: 0, left: -bleed, right: -bleed, overflow: "hidden", backgroundColor: theme.colors.paper }, veilStyle]}
    >
      <View pointerEvents="none" testID={scene ? `pass-${scene}` : flower ? "pass-flower" : theme.dark ? "pass-dark" : "pass-light"} style={StyleSheet.absoluteFill}>
        {scene && Celebrate ? (
          <>
            <SceneGround look={scene} dark={theme.dark} calm />
            <Guard what={`${scene} celebration`} color={theme.colors.ink}>
              <Celebrate w={w} h={h} still={still} />
            </Guard>
          </>
        ) : flower ? <FlowerScene w={w} h={h} still={still} /> : <WashScene w={w} h={h} still={still} dark={theme.dark} gold={theme.colors.saffron} blue={theme.colors.lapis} />}
      </View>

      <View style={{ flex: 1, paddingTop: space(6), paddingHorizontal: MARGIN }}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: space(4) }}>
          <Arrive at={AT.eyebrow} still={still}>
            <Text variant="eyebrow" color="inkSoft" style={{ textAlign: "center" }}>
              {eyebrow}
            </Text>
          </Arrive>
          <Arrive at={AT.name} ms={1100} still={still} style={{ alignSelf: "stretch", alignItems: "center", justifyContent: "center", marginTop: space(1) }}>
            <View pointerEvents="none" style={{ position: "absolute", left: "50%", top: "50%" }}>
              <Glow color={glow} peak={peak} size={Math.min(w, 420)} still={still} />
            </View>
            {/* One line, scaled down to fit a small phone. */}
            <Text selectable={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} maxFontSizeMultiplier={1} style={{ alignSelf: "stretch", fontFamily: FONTS.quran, fontSize: 72, lineHeight: 138, textAlign: "center", writingDirection: "rtl" }}>
              {arabic}
            </Text>
          </Arrive>
          <Arrive at={AT.title} still={still}>
            <Text variant="pageTitle" style={{ textAlign: "center" }}>
              {name}
            </Text>
          </Arrive>
          <Arrive at={AT.line} still={still}>
            <Text color="inkSoft" style={{ textAlign: "center", marginTop: space(1) }}>
              {line}
            </Text>
          </Arrive>
        </View>

        {/* The app's plain buttons (no glass), so they may fade in with the rest, last. */}
        <Arrive at={AT.buttons} still={still} style={{ gap: space(0.5), paddingBottom: bottom }}>
          <View pointerEvents={ready ? "auto" : "none"} style={{ gap: space(0.5) }}>
          <Button label={action} onPress={onAction} />
          {later && onLater ? <Button label={later} variant="text" onPress={onLater} /> : null}
          </View>
        </Arrive>
      </View>
    </Animated.View>
  );
}
