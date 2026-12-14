import { NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { GlassGrid } from "@/onboarding/Garden";
import { Meadow } from "@/onboarding/Hybrid";
import { Petal } from "@/onboarding/Quiet";
import { FLOWER_SKY } from "@/theme/tokens";

/*
  The Flower theme's ground (owner, 14 Dec): the onboarding garden behind the
  app. One still dawn sky, the fine glass tiles over it, a low meadow along
  the foot and a few petals drifting down. It takes the place of Breath's
  washes wherever Breath is drawn, so every screen that breathes in Light and
  Dark blooms in Flower.

  Kept cheap, since tabs stay mounted: the sky is one static gradient, and the
  petals only fall on the screen in front (a tab behind holds none). `calm`
  drops the petals and the meadow, for screens you read on. Under Reduce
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

const PETALS = 7;

export function FlowerGround({ calm = false }: { calm?: boolean }) {
  const still = useReducedMotion();
  const focused = useFocused();
  const { width: w, height: h } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: FLOWER_SKY.mid }]}>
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
      {calm || still || !focused ? null : Array.from({ length: PETALS }, (_, k) => <Petal key={k} k={k} w={w} h={h} />)}
      {calm ? null : <Meadow page={0} count={21} short={0.3} still={!!still} />}
      <GlassGrid w={w} h={h} />
    </View>
  );
}
