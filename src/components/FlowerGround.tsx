import { NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useRef, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { BlurView } from "expo-blur";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useTabTop } from "@/components/TabSafe";
import { FLAKES, GROUND_SKY, SnowDrift, Snowflake, TopFrost, WINTER_ON } from "@/components/Winter";
import { GlassGrid } from "@/onboarding/Garden";
import { Meadow } from "@/onboarding/Hybrid";
import { Petal } from "@/onboarding/Quiet";
import { windStir, windT, windX } from "@/onboarding/wind";
import { SceneGround } from "@/scenes/SceneGround";
import { isPrivateKey } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import { fromTop } from "@/lib/windowTop";

/*
  The Flower theme's ground (owner, 14 Dec): the onboarding garden behind the
  app. One still dawn sky, the fine glass tiles over it, a low meadow along
  the foot and a few petals drifting down (the top-left sprig was removed,
  owner 14 Dec). It takes the place of Breath's washes wherever Breath is
  drawn, so every screen that breathes in Light and Dark blooms in Flower.

  It always paints the whole window, status bar included, wherever its parent
  sits: it measures where it landed and reaches back up to the top (the
  owner: a flat lavender band showed above the sky under the status bar).

  Kept cheap, since tabs stay mounted: the sky is one static gradient, and the
  petals only fall on the screen in front (a tab behind holds none). `calm`
  drops the petals and meadow, for screens you read on. Under Reduce
  Motion nothing moves. With WINTER_ON (./Winter) it snows: a paler sky,
  snowflakes for petals, snow on the flowers and a drift along the foot.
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

/*
  Frost over the meadow while there is text to read over it (owner, 14 Dec:
  search results ran over the flowers and were hard to read). A light blur
  and a veil of the sky's own low colour over the lower half; the veil fades,
  the blur under it is not animated (an animated opacity over a blur draws it
  sharp mid fade).
*/
function Frost({ on, w, h }: { on: boolean; w: number; h: number }) {
  const still = useReducedMotion();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(on ? 1 : 0, { duration: still ? 0 : 450, easing: Easing.out(Easing.quad) });
  }, [on, still, v]);
  const veil = useAnimatedStyle(() => ({ opacity: v.value }));
  const top = Math.round(h * 0.45);
  return (
    <>
      {on ? <BlurView intensity={14} tint="light" style={{ position: "absolute", left: 0, top, width: w, height: h - top }} /> : null}
      <Animated.View style={[{ position: "absolute", left: 0, top, width: w, height: h - top }, veil]}>
        <Svg width={w} height={h - top}>
          <Defs>
            <LinearGradient id="flowerFrost" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={GROUND_SKY.mid} stopOpacity={0} />
              <Stop offset="0.35" stopColor={GROUND_SKY.low} stopOpacity={0.55} />
              <Stop offset="1" stopColor={GROUND_SKY.low} stopOpacity={0.72} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h - top} fill="url(#flowerFrost)" />
        </Svg>
      </Animated.View>
    </>
  );
}

export function FlowerGround({ calm = false, frost = false }: { calm?: boolean; frost?: boolean }) {
  const still = useReducedMotion();
  const focused = useFocused();
  const { width: w, height: h } = useWindowDimensions();
  const top = useTabTop();
  /* How far below the window's top this sits; the art is drawn that much higher. Never more than the
     status bar: a screen measured mid slide (a sheet rising) must not throw the sky off the top. */
  const box = useRef<View>(null);
  const [off, setOff] = useState(0);
  const measure = () => box.current?.measureInWindow?.((_x, y) => setOff(Number.isFinite(y) ? Math.min(top, Math.max(0, fromTop(y, top))) : 0));
  return (
    <View ref={box} onLayout={measure} pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={{ position: "absolute", top: -off, left: 0, width: w, height: h, backgroundColor: GROUND_SKY.mid }}>
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="flowerSky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={GROUND_SKY.top} />
              <Stop offset="0.55" stopColor={GROUND_SKY.mid} />
              <Stop offset="1" stopColor={GROUND_SKY.low} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h} fill="url(#flowerSky)" />
        </Svg>
        {calm || still || !focused ? null : WINTER_ON ? Array.from({ length: FLAKES }, (_, k) => <Snowflake key={k} k={k} w={w} h={h} />) : Array.from({ length: PETALS }, (_, k) => <Petal key={k} k={k} w={w} h={h} />)}
        {calm ? null : <Meadow page={0} count={21} short={MEADOW} still={!!still} snow={WINTER_ON} />}
        {calm || !WINTER_ON ? null : <SnowDrift w={w} h={h} />}
        {calm ? null : <Frost on={frost} w={w} h={h} />}
        <GlassGrid w={w} h={h} />
        {WINTER_ON ? <TopFrost w={w} h={h} /> : null}
      </View>
    </View>
  );
}

/* For screens that keep a plain ground in Light and Dark but should bloom in Flower (Progress). */
export function FlowerOnly() {
  const theme = useTheme();
  if (isPrivateKey(theme.key)) return <SceneGround look={theme.key} dark={theme.dark} words="page" />;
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
