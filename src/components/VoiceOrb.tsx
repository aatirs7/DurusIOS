import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";

import { HEARD, THEMES } from "@/theme/tokens";

/*
  A liquid orb that listens (owner, 28 Dec: "it should be like liquid, a fluid
  motion as you recite"). Layers of water roll inside a ball of glass, and thin
  skins of it wobble around the edge. In quiet they drift; a voice makes them
  run faster and higher, so it shows whether you are heard. Not listening, it
  rests, still and paler. The motion stops with the screen's own (reduce motion).
*/

/* The same in every look: blues of one family. */
const c = { deep: THEMES.light.colors.lapis, soft: THEMES.light.colors.lapisWash, bright: HEARD.light, mid: HEARD.dark };

const APath = Animated.createAnimatedComponent(Path);

/* A layer of water in a box of 100: how high it stands, how it tilts, its waves, and its colours from crest to floor. */
type Wave = { y: number; tilt: number; a: number; k: number; speed: number; top: string; low: string; o: number };
const WAVES: Wave[] = [
  { y: 24, tilt: -24, a: 7, k: 1.1, speed: 0.9, top: c.mid, low: c.bright, o: 0.75 },
  { y: 40, tilt: 20, a: 8, k: 1.35, speed: -1.15, top: c.soft, low: c.mid, o: 0.7 },
  { y: 52, tilt: -12, a: 7, k: 1.6, speed: 1.35, top: c.bright, low: c.deep, o: 0.8 },
  { y: 68, tilt: 14, a: 6, k: 1.25, speed: -1.6, top: c.mid, low: c.deep, o: 0.85 },
];
const STEPS = 10;

function Water({ w, i, t, voice }: { w: Wave; i: number; t: SharedValue<number>; voice: SharedValue<number> }) {
  const { y, a, k, speed } = w;
  const props = useAnimatedProps(() => {
    const p = t.value * speed + i * 1.9;
    const high = a * (0.55 + 1.25 * voice.value);
    const at = (x: number) => y - 5 * voice.value + high * Math.sin((x / 100) * Math.PI * 2 * k + p) + high * 0.45 * Math.sin((x / 100) * Math.PI * 2 * k * 1.9 - p * 1.4);
    /* Through the middles of its points, so the surface has no corners. */
    let px = -30;
    let py = at(px);
    let d = `M-30 140L-30 ${py.toFixed(2)}`;
    for (let s = 1; s <= STEPS; s++) {
      const x = -30 + (160 * s) / STEPS;
      const q = at(x);
      d += `Q${px.toFixed(2)} ${py.toFixed(2)} ${((px + x) / 2).toFixed(2)} ${((py + q) / 2).toFixed(2)}`;
      px = x;
      py = q;
    }
    return { d: `${d}L130 ${py.toFixed(2)}L130 140Z` };
  });
  return <APath animatedProps={props} fill={`url(#orb-w${i})`} opacity={w.o} transform={`rotate(${w.tilt} 50 50)`} />;
}

const POINTS = 9;
/* A skin of water round the ball, never quite round. Box of 100, the ball's edge at 34 from the middle. */
function Skin({ i, t, voice }: { i: number; t: SharedValue<number>; voice: SharedValue<number> }) {
  const props = useAnimatedProps(() => {
    const p = t.value * (i % 2 ? -0.8 : 0.7) + i * 2.1;
    const r0 = 34.5 + i * 0.8 + voice.value * (3 + i * 2.2);
    const a = 0.9 + voice.value * (2.2 + i);
    const xs: number[] = [];
    const ys: number[] = [];
    for (let s = 0; s < POINTS; s++) {
      const g = (s / POINTS) * Math.PI * 2;
      const r = r0 + a * Math.sin(g * 2 + p) + a * 0.7 * Math.sin(g * 3 - p * 1.7 + i);
      xs.push(50 + Math.cos(g) * r);
      ys.push(50 + Math.sin(g) * r);
    }
    /* A closed curve through all of them (Catmull-Rom, as cubics). */
    let d = `M${xs[0].toFixed(2)} ${ys[0].toFixed(2)}`;
    for (let s = 0; s < POINTS; s++) {
      const b = (s + POINTS - 1) % POINTS;
      const n = (s + 1) % POINTS;
      const m = (s + 2) % POINTS;
      d += `C${(xs[s] + (xs[n] - xs[b]) / 6).toFixed(2)} ${(ys[s] + (ys[n] - ys[b]) / 6).toFixed(2)} ${(xs[n] - (xs[m] - xs[s]) / 6).toFixed(2)} ${(ys[n] - (ys[m] - ys[s]) / 6).toFixed(2)} ${xs[n].toFixed(2)} ${ys[n].toFixed(2)}`;
    }
    return { d: `${d}Z` };
  });
  return <APath animatedProps={props} fill={i === 0 ? c.mid : c.bright} opacity={[0.4, 0.2, 0.12][i]} />;
}

export function VoiceOrb({ level, on, size }: { level: SharedValue<number>; on: boolean; size: number }) {
  const still = useReducedMotion();
  const t = useSharedValue(0);
  /* The level, eased, so the water swells with a phrase and does not twitch at every sound. */
  const voice = useSharedValue(0);
  const awake = useSharedValue(on ? 1 : 0);
  const frame = useFrameCallback((f) => {
    const dt = Math.min(64, f.timeSincePreviousFrame ?? 16) / 1000;
    const to = Math.min(1, Math.max(0, level.value) * 1.4);
    voice.value += (to - voice.value) * Math.min(1, dt * (to > voice.value ? 9 : 3.5));
    t.value += dt * (0.8 + 3.2 * voice.value);
  }, false);
  useEffect(() => {
    awake.value = withTiming(on ? 1 : 0, { duration: 500 });
    frame.setActive(on && !still);
    if (!on) voice.value = withTiming(0, { duration: 400 });
    return () => frame.setActive(false);
  }, [on, still, awake, voice, frame]);
  const ball = useAnimatedStyle(() => ({ opacity: 0.6 + 0.4 * awake.value, transform: [{ scale: 0.95 + 0.05 * awake.value + 0.07 * voice.value }] }));
  const skins = useAnimatedStyle(() => ({ opacity: awake.value }));
  const halo = useAnimatedStyle(() => ({ opacity: awake.value * (0.45 + 0.55 * voice.value), transform: [{ scale: 1 + 0.18 * voice.value }] }));
  const wide = size / 0.68;
  const glow = size * 1.7;
  const mid = (d: number) => ({ position: "absolute" as const, width: d, height: d });
  return (
    <View testID="voice-orb" pointerEvents="none" style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={[mid(glow), halo]}>
        <Svg width={glow} height={glow}>
          <Defs>
            <RadialGradient id="orb-halo" cx="50%" cy="50%" r="50%">
              <Stop offset="0.4" stopColor={c.mid} stopOpacity={0.55} />
              <Stop offset="1" stopColor={c.mid} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={glow / 2} cy={glow / 2} r={glow / 2} fill="url(#orb-halo)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[mid(wide), skins]}>
        <Svg width={wide} height={wide} viewBox="0 0 100 100">
          {[2, 1, 0].map((i) => (
            <Skin key={i} i={i} t={t} voice={voice} />
          ))}
        </Svg>
      </Animated.View>
      <Animated.View style={[mid(size), ball]}>
        <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, overflow: "hidden", backgroundColor: c.soft }]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Defs>
              {WAVES.map((w, i) => (
                <LinearGradient key={i} id={`orb-w${i}`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={w.top} />
                  <Stop offset="0.75" stopColor={w.low} />
                </LinearGradient>
              ))}
              <RadialGradient id="orb-rim" cx="50%" cy="44%" r="56%">
                <Stop offset="0.68" stopColor={c.deep} stopOpacity={0} />
                <Stop offset="1" stopColor={c.deep} stopOpacity={0.5} />
              </RadialGradient>
              <RadialGradient id="orb-shine" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="white" stopOpacity={0.9} />
                <Stop offset="1" stopColor="white" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            {WAVES.map((w, i) => (
              <Water key={i} w={w} i={i} t={t} voice={voice} />
            ))}
            {/* The glass: darker at its rim, a light caught at the top. */}
            <Circle cx={50} cy={50} r={50} fill="url(#orb-rim)" />
            <Ellipse cx={38} cy={16} rx={25} ry={11} fill="url(#orb-shine)" />
          </Svg>
        </View>
      </Animated.View>
    </View>
  );
}
