import { useEffect, useMemo } from "react";
import { View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";

/*
  Words that settle out of light (owner, 26 Dec: "the slide in animations
  suck"). A title comes letter by letter, a sentence word by word, each in
  its own scattered turn, from a little larger and unlit to its place.
  Nothing slides. Read out as one line.
*/
/* A space that keeps its width at the end of a piece. */
const NBSP = "\u00a0";
const rnd = (i: number) => {
  const v = Math.sin(i * 78.233 + 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

function Bit({ v, d, grow, style, text }: { v: SharedValue<number>; d: number; grow: number; style: StyleProp<TextStyle>; text: string }) {
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (v.value - d) / 0.42));
    const e = 1 - Math.pow(1 - q, 3);
    return { opacity: q * q * (3 - 2 * q), transform: [{ scale: 1 + grow * (1 - e) }] };
  });
  return (
    <Animated.Text maxFontSizeMultiplier={1.15} style={[style, st]}>
      {text}
    </Animated.Text>
  );
}

export function Letters({ text, by = "letter", at = 0, ms, still, style, box }: { text: string; by?: "letter" | "word"; at?: number; ms?: number; still: boolean; style: StyleProp<TextStyle>; box?: StyleProp<ViewStyle> }) {
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const long = ms ?? (by === "letter" ? 1500 : 900 + words.length * 70);
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    v.value = still ? 1 : withDelay(at, withTiming(1, { duration: long, easing: Easing.linear }));
  }, [at, long, still, v]);
  let k = 0;
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={text} style={[{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center" }, box]}>
      {words.map((w, i) => {
        const space = i < words.length - 1 ? NBSP : "";
        if (by === "word") return <Bit key={i} v={v} d={(0.75 * i) / words.length * 0.58 + rnd(i + text.length) * 0.14} grow={0.08} style={style} text={w + space} />;
        return (
          <View key={i} style={{ flexDirection: "row" }}>
            {[...(w + space)].map((c, j) => (
              <Bit key={j} v={v} d={rnd(++k + text.length) * 0.58} grow={0.7} style={style} text={c} />
            ))}
          </View>
        );
      })}
    </View>
  );
}
