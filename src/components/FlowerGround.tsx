/* eslint-disable no-restricted-syntax -- painted illustration: the sprig's branch, leaf and blossom colours are artwork, not UI tokens; every UI colour still comes from the theme. */
import { NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useRef, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { Easing, useReducedMotion, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { useTabTop } from "@/components/TabSafe";
import { Flower, GlassGrid } from "@/onboarding/Garden";
import { Meadow } from "@/onboarding/Hybrid";
import { Petal } from "@/onboarding/Quiet";
import { windStir, windT, windX } from "@/onboarding/wind";
import { FLOWER_SKY } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

/*
  The Flower theme's ground (owner, 14 Dec): the onboarding garden behind the
  app. One still dawn sky, the fine glass tiles over it, a blossom sprig
  reaching in from the top left, a low meadow along the foot and a few petals
  drifting down. It takes the place of Breath's washes wherever Breath is
  drawn, so every screen that breathes in Light and Dark blooms in Flower.

  It always paints the whole window, status bar included, wherever its parent
  sits: it measures where it landed and reaches back up to the top (the
  owner: a flat lavender band showed above the sky under the status bar).

  Kept cheap, since tabs stay mounted: the sky is one static gradient, and the
  petals only fall on the screen in front (a tab behind holds none). `calm`
  drops the petals, sprig and meadow, for screens you read on. Under Reduce
  Motion nothing moves.
*/
function useFocused(): boolean {
  /* Read the context rather than useIsFocused, which throws outside a navigator (tests, the root). */
  const nav = useContext(NavigationContext);
  const [focused, setFocused] = useState(() => nav?.isFocused() ?? true);
  useEffect(() => {
    if (!nav) return;
    setFocused(nav.isFocused());
    const on = nav.addListener("focus", () => setFocused(true));
    const off = nav.addListener("blur", () => setFocused(false));
    return () => {
      on();
      off();
    };
  }, [nav]);
  return focused;
}

const PETALS = 9;
/* How tall the meadow grows, as a share of the screen per stem (owner: a little higher, 14 Dec). */
const MEADOW = 0.46;

/* A blossom branch coming in from the left edge under the status bar, in the empty upper corner. */
const SPRIG = [
  { x: 30, y: 34, r: 15, rot: 10, petal: "#F4C7D0", edge: "#E9AFBC" },
  { x: 62, y: 64, r: 11, rot: -20, petal: "#FBF7EE", edge: "#E9E1D2" },
  { x: 16, y: 86, r: 12, rot: 30, petal: "#C9B8EE", edge: "#B3A0E0" },
  { x: 50, y: 118, r: 9, rot: 5, petal: "#F9DDE3", edge: "#EBC3CC" },
];
function Sprig({ top }: { top: number }) {
  const W = 110;
  const H = 150;
  return (
    <Svg width={W} height={H} style={{ position: "absolute", left: 0, top: top + 4 }} opacity={0.92}>
      <Path d="M-6 6 C 30 20, 60 46, 64 74 S 52 120, 52 146" stroke="#6E8B5A" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <Path d="M24 26 C 18 50, 14 70, 16 90" stroke="#6E8B5A" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <G>
        <Ellipse cx={46} cy={40} rx={4} ry={9} fill="#8DB07A" transform="rotate(-50 46 40)" />
        <Ellipse cx={70} cy={96} rx={3.6} ry={8} fill="#8DB07A" transform="rotate(30 70 96)" />
        <Ellipse cx={22} cy={62} rx={3.2} ry={7} fill="#8DB07A" transform="rotate(-25 22 62)" />
      </G>
      {SPRIG.map((f) => (
        <Flower key={`${f.x}-${f.y}`} x={f.x} y={f.y} r={f.r} rot={f.rot} petal={f.petal} edge={f.edge} />
      ))}
      <Circle cx={56} cy={142} r={4} fill="#F4C7D0" />
      <Circle cx={68} cy={78} r={3} fill="#F9DDE3" />
    </Svg>
  );
}

export function FlowerGround({ calm = false }: { calm?: boolean }) {
  const still = useReducedMotion();
  const focused = useFocused();
  const top = useTabTop();
  const { width: w, height: h } = useWindowDimensions();
  /* How far below the window's top this sits; the art is drawn that much higher. Never more than the
     status bar: a screen measured mid slide (a sheet rising) must not throw the sky off the top. */
  const box = useRef<View>(null);
  const [off, setOff] = useState(0);
  const measure = () => box.current?.measureInWindow?.((_x, y) => setOff(Number.isFinite(y) ? Math.min(top, Math.max(0, y)) : 0));
  return (
    <View ref={box} onLayout={measure} pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={{ position: "absolute", top: -off, left: 0, width: w, height: h, backgroundColor: FLOWER_SKY.mid }}>
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="flowerSky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={FLOWER_SKY.top} />
              <Stop offset="0.55" stopColor={FLOWER_SKY.mid} />
              <Stop offset="1" stopColor={FLOWER_SKY.low} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h} fill="url(#flowerSky)" />
        </Svg>
        {calm ? null : <Sprig top={top} />}
        {calm || still || !focused ? null : Array.from({ length: PETALS }, (_, k) => <Petal key={k} k={k} w={w} h={h} />)}
        {calm ? null : <Meadow page={0} count={21} short={MEADOW} still={!!still} />}
        <GlassGrid w={w} h={h} />
      </View>
    </View>
  );
}

/* For screens that keep a plain ground in Light and Dark but should bloom in Flower (Progress). */
export function FlowerOnly() {
  const theme = useTheme();
  return theme.key === "flower" ? <FlowerGround /> : null;
}

/*
  Run a finger through the flowers and they stir (owner, 14 Dec): a soft,
  blurred rustle, not a push. A clear strip over the meadow's band at the
  foot of the screen, put on top of the page by the screen that wants it
  (Search, when idle). While a finger moves, the stems near it start to sway
  gently, each at its own pace; after it lifts they settle over a couple of
  seconds. Flower theme only, and still under Reduce Motion.
*/
const soft = Easing.out(Easing.quad);
function stir(x: number) {
  windX.value = withTiming(x, { duration: 500, easing: soft });
  windStir.value = withTiming(0.8, { duration: 700, easing: soft });
  /* The sway clock keeps running a while past the last touch, so the settling still moves. */
  windT.value = withTiming(windT.value + 5, { duration: 5000, easing: Easing.linear });
}
function settle() {
  windStir.value = withTiming(0, { duration: 2600, easing: soft });
}

export function Rustle() {
  const theme = useTheme();
  const still = useReducedMotion();
  const { height: h } = useWindowDimensions();
  if (theme.key !== "flower" || still) return null;
  return (
    <View
      accessible={false}
      style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: Math.round(h * 0.2) }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        windX.value = e.nativeEvent.pageX;
        stir(e.nativeEvent.pageX);
      }}
      onResponderMove={(e) => stir(e.nativeEvent.pageX)}
      onResponderRelease={settle}
      onResponderTerminate={settle}
    />
  );
}
