import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PanResponder, Pressable, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { Text } from "@/components/Text";
import { WORDS_ATTRIBUTION } from "@/data/wordsContent";
import { haptics } from "@/lib/haptics";
import { PageBloom } from "@/onboarding/Hybrid";
import { space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";

import { knownFaces, tenCommon } from "../collect";
import { myMine, plainWords } from "../mine";
import { Fade } from "./bits";

/* The garden's pages that are played with: a flower grown by holding, one turned by a finger, and words that say what they mean. */

const GROW_MS = 2200;
/* The number climbs for as long as the flower is held, and the flower with it. */
export function Grow({ to, size, still, ground, on, children }: { to: number; size: number; still: boolean; ground: string; on: string; children: (n: number) => ReactNode }) {
  const [share, setShare] = useState(still ? 1 : 0);
  const g = useSharedValue(still ? 1 : 0);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);
  const stop = () => {
    clearInterval(timer.current);
    timer.current = undefined;
  };
  const start = () => {
    if (share >= 1 || timer.current) return;
    haptics.select();
    const from = share;
    const t0 = Date.now();
    let tick = Math.floor(from * 10);
    timer.current = setInterval(() => {
      const s = Math.min(1, from + (Date.now() - t0) / GROW_MS);
      g.value = withTiming(s, { duration: 60, easing: Easing.linear });
      setShare(s);
      if (Math.floor(s * 10) > tick) {
        tick = Math.floor(s * 10);
        haptics.select();
      }
      if (s >= 1) {
        stop();
        haptics.hold();
      }
    }, 40);
  };
  const all = () => {
    stop();
    g.value = withTiming(1, { duration: 600 });
    setShare(1);
  };
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 0.34 + 0.66 * g.value }, { rotate: `${(1 - g.value) * -70}deg` }] }));
  const done = share >= 1;
  return (
    <View style={{ alignItems: "center", gap: space(1.5), alignSelf: "stretch" }}>
      <Pressable accessibilityRole="button" accessibilityLabel={done ? "A flower, grown" : "Hold to grow it"} onPressIn={start} onPressOut={stop} onAccessibilityTap={all} accessibilityActions={[{ name: "activate" }]} onAccessibilityAction={all} hitSlop={20} style={{ width: size, height: size }}>
        <Animated.View pointerEvents="none" style={st}>
          <PageBloom pageKey="read" size={size} still={still} />
        </Animated.View>
      </Pressable>
      {share > 0 ? (
        children(Math.max(1, Math.round(to * share)))
      ) : (
        <View style={{ height: 132, alignItems: "center", justifyContent: "center" }}>
          <View pointerEvents="none" style={{ borderRadius: 24, height: 48, paddingHorizontal: space(3), justifyContent: "center", backgroundColor: ground }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 17, color: on, textAlign: "center" }}>Hold the flower to grow it</Text>
          </View>
        </View>
      )}
    </View>
  );
}

/* Turned by a finger around its middle, and carried on a little by the throw. */
export function Spin({ still, children }: { still: boolean; children: ReactNode }) {
  const a = useSharedValue(0);
  const mid = useRef({ x: 0, y: 0 });
  const box = useRef<View>(null);
  const pan = useMemo(() => {
    let was = 0;
    let now = 0;
    let speed = 0;
    const at = (x: number, y: number) => (Math.atan2(y - mid.current.y, x - mid.current.x) * 180) / Math.PI;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        was = at(e.nativeEvent.pageX, e.nativeEvent.pageY);
        now = a.value;
        speed = 0;
      },
      onPanResponderMove: (e) => {
        const b = at(e.nativeEvent.pageX, e.nativeEvent.pageY);
        const d = ((b - was + 540) % 360) - 180;
        was = b;
        speed = d;
        now += d;
        a.value = now;
      },
      onPanResponderRelease: () => {
        if (still) return;
        a.value = withTiming(now + Math.max(-60, Math.min(60, speed * 9)), { duration: 1100, easing: Easing.out(Easing.cubic) });
      },
    });
  }, [a, still]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${a.value}deg` }] }));
  return (
    <View
      ref={box}
      collapsable={false}
      onLayout={() => box.current?.measureInWindow?.((x, y, w, h) => (mid.current = { x: x + w / 2, y: y + h / 2 }))}
      {...pan.panHandlers}
    >
      <Animated.View pointerEvents="none" style={st}>
        {children}
      </Animated.View>
    </View>
  );
}

/* Words of the Quran; a touched one stands out and its meaning is told under them. */
export function Meanings({ known, hour, still }: { known: boolean; hour: { ink: string; soft: string }; still: boolean }) {
  const list = useMemo(() => {
    const mine = known ? myMine().words : [];
    const list = mine.length >= 3 ? mine.slice(0, 10) : plainWords(10);
    /* No meanings on this phone yet: the words by themselves. */
    return list.length >= 3 ? list : (known ? knownFaces(10) : tenCommon().faces).map((arabic) => ({ arabic, english: "" }));
  }, [known]);
  const told = list[0]?.english !== "";
  const [on, setOn] = useState<number | null>(null);
  return (
    <View style={{ alignItems: "center", alignSelf: "stretch" }}>
      <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "center", columnGap: space(2.25) }}>
        {list.map((x, k) => (
          <Pressable
            key={x.arabic}
            accessibilityRole="button"
            accessibilityLabel={x.english || x.arabic}
            disabled={!told}
            hitSlop={4}
            onPress={() => {
              haptics.select();
              setOn(k);
            }}
          >
            <Text selectable={false} style={{ fontFamily: FONTS.quran, fontSize: [32, 27, 36, 29][k % 4], lineHeight: 64, color: hour.ink, opacity: on === null || on === k ? 1 : 0.45, writingDirection: "rtl" }}>
              {x.arabic}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={{ height: 62, alignSelf: "stretch", alignItems: "center", justifyContent: "center" }}>
        {on === null && told ? <Text style={{ fontSize: 18, color: hour.soft, textAlign: "center" }}>Touch a word to see what it means</Text> : null}
        {on !== null ? (
          <Fade k={on} still={still} wait={0}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 25, color: hour.ink, textAlign: "center" }}>{list[on].english}</Text>
            <Text style={{ fontSize: 11, color: hour.soft, textAlign: "center" }}>{WORDS_ATTRIBUTION}</Text>
          </Fade>
        ) : null}
      </View>
    </View>
  );
}
