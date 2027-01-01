import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { interpolateColor, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";

import { Text } from "@/components/Text";
import { withAlpha } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

/*
  The Qibla dial (owner, 1 Jan 2027: "in line with our app theme, more
  modern"). The ring is Barakah's ring: its arc is how far is left to turn,
  from the top of the phone to the Kaaba, and it closes as you turn. Facing
  it, the whole ring fills in the green of something done. Every color is the
  look's own.
*/

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);

/* The Kaaba, drawn with the same thin line as the practices' icons. */
export function KaabaIcon({ size, color, band }: { size: number; color: string; band: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 2.8l8 3.7v11L12 21.2l-8-3.7v-11zM4 6.5l8 3.7 8-3.7M12 10.2v11" stroke={color} strokeWidth={1.5} />
      <Path d="M4.4 10l7.6 3.5 7.6-3.5" stroke={band} strokeWidth={1.9} />
    </Svg>
  );
}

const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);
const NAMES = [
  ["N", 0],
  ["E", 90],
  ["S", 180],
  ["W", 270],
] as const;

export function QiblaDial({
  size,
  turnAt,
  northAt,
  on,
  facing,
  children,
}: {
  size: number;
  turnAt: SharedValue<number>;
  northAt: SharedValue<number>;
  /* A compass is speaking; without one the dial stands with north at the top. */
  on: boolean;
  facing: boolean;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  const still = useReducedMotion();
  const c = size / 2;
  const stroke = Math.round(size * 0.042);
  const token = Math.round(size * 0.17);
  const r = c - token / 2;
  const inner = r - stroke / 2 - 8;
  const { lapis, verdigris, track, inkSoft, inkFaint, surface, rule } = theme.colors;

  const done = useSharedValue(facing ? 1 : 0);
  useEffect(() => {
    done.value = withTiming(facing ? 1 : 0, { duration: still ? 0 : 420 });
  }, [facing, done, still]);

  const arc = useAnimatedProps(() => {
    /* -180 to 180, as the value itself runs on past a full turn. */
    const t = ((((turnAt.value + 180) % 360) + 360) % 360) - 180;
    const a = (t * Math.PI) / 180;
    const x = c + r * Math.sin(a);
    const y = c - r * Math.cos(a);
    return {
      d: `M${c} ${c - r}A${r} ${r} 0 0 ${t >= 0 ? 1 : 0} ${x.toFixed(2)} ${y.toFixed(2)}`,
      stroke: interpolateColor(done.value, [0, 1], [lapis, verdigris]),
    };
  });
  const full = useAnimatedProps(() => ({ opacity: done.value }));
  const dial = useAnimatedStyle(() => ({ transform: [{ rotate: `${northAt.value}deg` }] }));
  const kaaba = useAnimatedStyle(() => {
    const a = (turnAt.value * Math.PI) / 180;
    return { transform: [{ translateX: r * Math.sin(a) }, { translateY: -r * Math.cos(a) }, { scale: 1 + 0.12 * done.value }] };
  });
  const glow = useAnimatedStyle(() => ({ opacity: done.value, transform: [{ scale: 0.86 + 0.14 * done.value }] }));
  const halo = size * 1.5;

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", width: halo, height: halo }, glow]}>
        <Svg width={halo} height={halo}>
          <Defs>
            <RadialGradient id="qibla-glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0.45" stopColor={verdigris} stopOpacity={theme.dark ? 0.5 : 0.42} />
              <Stop offset="1" stopColor={verdigris} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={halo / 2} cy={halo / 2} r={halo / 2} fill="url(#qibla-glow)" />
        </Svg>
      </Animated.View>

      {/* The face, so the words read on every look. */}
      <View style={{ position: "absolute", width: inner * 2, height: inner * 2, borderRadius: inner, backgroundColor: withAlpha(surface, theme.dark ? 0.72 : 0.8), borderWidth: 1, borderColor: withAlpha(rule, 0.7) }} />

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, dial]}>
        <Svg width={size} height={size}>
          {TICKS.map((d) => {
            const big = d % 30 === 0;
            if (d % 90 === 0) return null;
            const a = (d * Math.PI) / 180;
            const from = inner - 9;
            const to = from - (big ? 11 : 6);
            return (
              <Path
                key={d}
                d={`M${c + from * Math.sin(a)} ${c - from * Math.cos(a)}L${c + to * Math.sin(a)} ${c - to * Math.cos(a)}`}
                stroke={big ? inkSoft : inkFaint}
                strokeWidth={big ? 1.8 : 1.2}
                strokeLinecap="round"
                opacity={big ? 0.9 : 0.6}
              />
            );
          })}
        </Svg>
        {NAMES.map(([n, d]) => (
          <View key={n} style={[StyleSheet.absoluteFill, { alignItems: "center", paddingTop: c - inner + 5, transform: [{ rotate: `${d}deg` }] }]}>
            <Text variant="label" maxFontSizeMultiplier={1.1} color={n === "N" ? "lapis" : "inkSoft"}>
              {n}
            </Text>
          </View>
        ))}
      </Animated.View>

      <Svg pointerEvents="none" width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={c} cy={c} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {on ? <APath animatedProps={arc} strokeWidth={stroke} strokeLinecap="round" fill="none" /> : null}
        <ACircle animatedProps={full} cx={c} cy={c} r={r} stroke={verdigris} strokeWidth={stroke} fill="none" />
        {/* The top of the phone. */}
        {on ? <Circle cx={c} cy={c - r} r={stroke * 0.24} fill={surface} /> : null}
      </Svg>

      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            width: token,
            height: token,
            borderRadius: token / 2,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: surface,
            borderWidth: 1.5,
            borderColor: facing ? verdigris : lapis,
          },
          kaaba,
        ]}
      >
        <KaabaIcon size={token * 0.58} color={facing ? verdigris : lapis} band={theme.colors.saffron} />
      </Animated.View>

      <View style={{ width: inner * 1.35, alignItems: "center" }}>{children}</View>
    </View>
  );
}
