/* eslint-disable no-restricted-syntax -- painted illustration: flower and petal colours are artwork, not UI tokens; every UI colour still comes from the theme. */
import { useEffect } from "react";
import { useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";

import { WINTER } from "@/theme/tokens";

import { Flower, PAGES, SkyLayer } from "./Garden";
import { windStir, windT, windX } from "./wind";

/*
  Shared pieces for the onboarding looks: each tab's three things, the sky,
  the bloom colours, the growing meadow's stems and the drifting petals.
  The looks themselves are in ./Hybrid and ./Journey.
*/

/* Three short things each tab does, in the app's own words. */
export const BITS: Record<string, [string, string, string]> = {
  search: ["I feel anxious", "Surah Al-Kahf", "Patience"],
  read: ["Word by word", "Transliteration", "Recite along"],
  progress: ["Your ring", "Every ayah", "Each juz"],
  learn: ["Common words", "Before you forget", "Speed drill"],
  barakah: ["Fajr", "Morning and evening adhkar", "Daily portion"],
};

/* The sky only: the five hours cross-fading, under the glass tiles. */
export function Sky({ at }: { at: SharedValue<number> }) {
  const { width: w, height: h } = useWindowDimensions();
  return (
    <>
      {PAGES.map((x, i) => (
        <SkyLayer key={x.key} p={x} i={i} at={at} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- 4. Bloom ---------- */

export const BLOOMS: Record<string, { petal: string; inner: string; heart: string }> = {
  search: { petal: "#FBF7EE", inner: "#F3E6C8", heart: "#E39A2E" },
  read: { petal: "#F4C7D0", inner: "#F9DDE3", heart: "#C9566E" },
  progress: { petal: "#F5CF7A", inner: "#FBE3A8", heart: "#B9771F" },
  learn: { petal: "#C9B8EE", inner: "#E3D8F7", heart: "#6B57C2" },
  barakah: { petal: "#E4DEFA", inner: "#F7F5FF", heart: "#F1D27A" },
};

/* ---------- 5. Meadow ---------- */

const MEADOW_COLORS = ["#FBF7EE", "#C9B8EE", "#F4C7D0", "#8B7BD8", "#F5CF7A", "#E3D8F7"];
export const PER_PAGE = 7;

/* A fixed, scattered meadow: the same spots every time. */
export const STEMS = Array.from({ length: PER_PAGE * 5 }, (_, k) => {
  const r1 = ((k * 7919) % 97) / 97;
  const r2 = ((k * 104729) % 89) / 89;
  const r3 = ((k * 1299709) % 83) / 83;
  return { x: 0.04 + ((k * 0.381966) % 1) * 0.92, tall: 0.1 + r1 * 0.3, r: 11 + r2 * 16, rot: r3 * 60 - 30, color: MEADOW_COLORS[k % MEADOW_COLORS.length], bell: k % 3 === 1 };
});

/* One flower on its stem, growing up out of the ground when it mounts. */
export function Stem({ k, w, h, still, short = 1, snow = false }: { k: number; w: number; h: number; still: boolean; short?: number; snow?: boolean }) {
  const s = STEMS[k];
  const stemH = s.tall * h * short;
  const boxW = s.r * 2 + 8;
  const boxH = stemH + s.r + 4;
  const g = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    g.value = withDelay((k % PER_PAGE) * 110, withTiming(1, { duration: 1100, easing: Easing.out(Easing.back(1.2)) }));
  }, [still, g, k]);
  /* A soft stir when a finger passes near (./wind): each stem sways a few degrees at its own pace and
     phase, more the nearer it stands, never all one way. */
  const x0 = s.x * w;
  const give = 3 + ((k * 37) % 5);
  const pace = 4.5 + ((k * 53) % 7) * 0.45;
  const phase = ((k * 2.399) % 6.283);
  const rise = useAnimatedStyle(() => {
    const d = (x0 - windX.value) / 120;
    const near = Math.exp(-d * d);
    return { transform: [{ translateY: (1 - g.value) * boxH }, { rotate: `${windStir.value * near * give * Math.sin(windT.value * pace + phase)}deg` }] };
  });
  const cx = boxW / 2;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", bottom: 0, left: s.x * w - cx, width: boxW, height: boxH, transformOrigin: "50% 100%" }, rise]}>
      <Svg width={boxW} height={boxH}>
        <Path d={`M${cx} ${boxH} Q${cx + (k % 2 ? 6 : -6)} ${boxH - stemH / 2} ${cx} ${s.r + 2}`} stroke="#5E8B4A" strokeWidth={2} fill="none" opacity={0.85} />
        {s.bell ? (
          <G transform={`translate(${cx} ${s.r + 2}) rotate(${s.rot})`}>
            {[0, 72, 144, 216, 288].map((a) => (
              <Ellipse key={a} cx={0} cy={-s.r * 0.5} rx={s.r * 0.46} ry={s.r * 0.56} fill={s.color} opacity={0.9} transform={`rotate(${a})`} />
            ))}
            <Circle r={s.r * 0.2} fill="#5E4FB3" />
          </G>
        ) : (
          <Flower x={cx} y={s.r + 2} r={s.r} rot={s.rot} petal={s.color} edge={s.color} />
        )}
        {snow ? <SnowCap cx={cx} cy={s.r + 2} r={s.r} /> : null}
      </Svg>
    </Animated.View>
  );
}

/*
  Winter (components/Winter): a soft cap of snow resting on the top of a
  flower head, flat and rounded like the petals, with a cold shade along
  its underside so it reads as sitting on the bloom.
*/
function SnowCap({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const l = cx - r * 0.86;
  const rt = cx + r * 0.86;
  const base = cy - r * 0.3;
  return (
    <G>
      <Path d={`M${l} ${base} Q${cx} ${cy - r * 1.66} ${rt} ${base} Q${cx} ${cy - r * 0.02} ${l} ${base} Z`} fill={WINTER.shade} />
      <Path d={`M${l} ${base - 1} Q${cx} ${cy - r * 1.7} ${rt} ${base - 1} Q${cx} ${cy - r * 0.2} ${l} ${base - 1} Z`} fill={WINTER.snow} />
    </G>
  );
}

/* ---------- 6. Petals ---------- */

const PETALS = Array.from({ length: 16 }, (_, k) => ({
  x: ((k * 0.618034) % 1) * 1.1 - 0.05,
  ms: 9000 + ((k * 3779) % 7000),
  delay: (k * 1373) % 9000,
  spin: k % 2 ? 1 : -1,
  size: 9 + ((k * 31) % 9),
  color: ["#FBF7EE", "#F4C7D0", "#E3D8F7", "#F9DDE3"][k % 4],
}));

/* One petal drifting down the whole screen, swinging side to side as it falls. */
export function Petal({ k, w, h }: { k: number; w: number; h: number }) {
  const d = PETALS[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const fall = h + 80;
  const spin = d.spin;
  const style = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.9 : 0,
    transform: [
      { translateX: x0 + Math.sin(v.value * 12.566 + x0) * 22 },
      { translateY: -40 + v.value * fall },
      { rotate: `${v.value * 540 * spin}deg` },
    ],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, style]}>
      <Svg width={d.size * 2} height={d.size * 2}>
        <Ellipse cx={d.size} cy={d.size} rx={d.size * 0.55} ry={d.size} fill={d.color} />
      </Svg>
    </Animated.View>
  );
}
