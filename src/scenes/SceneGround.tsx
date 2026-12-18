import { NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useRef, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { BlurView } from "expo-blur";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useTabTop } from "@/components/TabSafe";
import { GlassGrid } from "@/onboarding/Garden";
import { SCENE_SKY, THEMES, type PrivateKey } from "@/theme/tokens";

import { Guard } from "./Guard";

import { SCENES } from "./index";

/*
  A private look's ground (owner, 17 Dec): its sky, its scenery, what drifts
  through it, and over all of it the same fine glass tiles as the Flower
  garden. It takes Breath's place the way FlowerGround does, and follows the
  same rules: it paints the whole window wherever its parent sits, the sky is
  one static gradient, things drift only on the screen in front, and `calm`
  (screens you read on) keeps just the sky and the tiles.
*/
function useFocused(): boolean {
  /* The context, not useIsFocused, which throws outside a navigator (tests, the root). */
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

/* A veil of the sky's own low colour over the scenery while text runs over it (Search results). The blur under it is not animated. */
function Veil({ on, w, h, look, dark }: { on: boolean; w: number; h: number; look: PrivateKey; dark: boolean }) {
  const still = useReducedMotion();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(on ? 1 : 0, { duration: still ? 0 : 450, easing: Easing.out(Easing.quad) });
  }, [on, still, v]);
  const veil = useAnimatedStyle(() => ({ opacity: v.value }));
  const sky = SCENE_SKY[look];
  const top = Math.round(h * 0.45);
  const id = `sceneVeil-${look}`;
  return (
    <>
      {on ? <BlurView intensity={14} tint={dark ? "dark" : "light"} style={{ position: "absolute", left: 0, top, width: w, height: h - top }} /> : null}
      <Animated.View style={[{ position: "absolute", left: 0, top, width: w, height: h - top }, veil]}>
        <Svg width={w} height={h - top}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={sky.mid} stopOpacity={0} />
              <Stop offset="0.35" stopColor={sky.low} stopOpacity={0.55} />
              <Stop offset="1" stopColor={sky.low} stopOpacity={0.72} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h - top} fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
    </>
  );
}

export function SceneGround({ look, dark, calm = false, frost = false }: { look: PrivateKey; dark: boolean; calm?: boolean; frost?: boolean }) {
  const still = !!useReducedMotion();
  const focused = useFocused();
  const { width: w, height: h } = useWindowDimensions();
  const top = useTabTop();
  const box = useRef<View>(null);
  const [off, setOff] = useState(0);
  const measure = () => box.current?.measureInWindow?.((_x, y) => setOff(Number.isFinite(y) ? Math.min(top, Math.max(0, y)) : 0));
  const sky = SCENE_SKY[look];
  const scene = SCENES[look];
  const id = `sceneSky-${look}`;
  return (
    <View ref={box} onLayout={measure} pointerEvents="none" testID={`scene-${look}`} style={StyleSheet.absoluteFill}>
      <View style={{ position: "absolute", top: -off, left: 0, width: w, height: h, backgroundColor: sky.mid, overflow: "hidden" }}>
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={sky.top} />
              <Stop offset="0.55" stopColor={sky.mid} />
              <Stop offset="1" stopColor={sky.low} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h} fill={`url(#${id})`} />
        </Svg>
        {calm ? null : (
          <Guard what={`${look} scenery`} color={THEMES[look].colors.ink}>
            <scene.Scenery w={w} h={h} still={still} />
          </Guard>
        )}
        {calm || still || !focused ? null : (
          <Guard what={`${look} drift`} color={THEMES[look].colors.ink}>
            <scene.Drift w={w} h={h} />
          </Guard>
        )}
        {calm ? null : <Veil on={frost} w={w} h={h} look={look} dark={dark} />}
        {/* The tiles are white lines made for a pale sky; on the night look they are kept faint. A still opacity, never animated. */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, dark && { opacity: 0.3 }]}>
          <GlassGrid w={w} h={h} />
        </View>
      </View>
    </View>
  );
}
