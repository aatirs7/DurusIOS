import { useMemo, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type GestureResponderEvent } from "react-native";
import Animated, { FadeIn, FadeOut, useSharedValue, withTiming } from "react-native-reanimated";

import { Arabic } from "@/components/Arabic";
import { Picture } from "@/components/Picture";
import { Text } from "@/components/Text";
import { WORDS_ATTRIBUTION } from "@/data/wordsContent";
import { haptics } from "@/lib/haptics";
import { space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";

import { Frame, giant, Pill, useStory, wish } from "../kit";
import { useWrapped } from "../store";

import type { Look, Tone, Touch } from "./kit";
import { NEXT, type Page } from "./tale";

/*
  Tells the story in any of the looks: the picture behind, the words over it.
  A tap goes on, on the left it goes back, and a finger held and moved plays
  with the picture. The words fade in once the picture has made room.
*/
const TAP = 10;

export function Teller({ look, pages, onDone }: { look: Look; pages: Page[]; onDone: () => void }) {
  const { w, h, insets, still, page: at, go, last } = useStory(pages.length);
  const page = pages[at];
  const tone = look.tone(page.id);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const force = useSharedValue(0);
  const touch = useMemo<Touch>(() => ({ x, y, dx, dy, force }), [x, y, dx, dy, force]);
  const from = useRef({ x: 0, y: 0, moved: false });
  const start = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent;
    from.current = { x: pageX, y: pageY, moved: false };
    x.value = pageX;
    y.value = pageY;
    if (!still) force.value = withTiming(1, { duration: 500 });
  };
  const move = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent;
    const [a, b] = [pageX - from.current.x, pageY - from.current.y];
    if (Math.hypot(a, b) > TAP) from.current.moved = true;
    if (still) return;
    x.value = pageX;
    y.value = pageY;
    dx.value = a;
    dy.value = b;
  };
  const letGo = () => {
    dx.value = withTiming(0, { duration: 700 });
    dy.value = withTiming(0, { duration: 700 });
    force.value = withTiming(0, { duration: 700 });
  };
  const end = () => {
    letGo();
    if (from.current.moved) return;
    go(from.current.x < w * 0.28 ? -1 : 1);
  };
  const [sharing, setSharing] = useState(false);
  const pill = (label: string, onPress: () => void, plain = false) => <Pill label={label} onPress={onPress} bg={plain ? tone.on : tone.ink} ink={plain ? tone.ink : tone.on} />;
  return (
    <View style={{ flex: 1, backgroundColor: look.ground }} onStartShouldSetResponder={() => true} onResponderGrant={start} onResponderMove={move} onResponderRelease={end} onResponderTerminate={letGo}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <look.Art page={page.id} turn={at} w={w} h={h} still={still} touch={touch} />
      </View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", paddingHorizontal: Math.max(look.side, (w - 460) / 2) }]}>
        <Animated.View key={at} testID="words" entering={still ? undefined : FadeIn.delay(at === 0 ? 300 : look.wait).duration(600)} exiting={still ? undefined : FadeOut.duration(220)} style={{ alignSelf: "stretch", alignItems: "center" }}>
          <Words page={page} tone={tone} size={look.size * (h < 700 ? 0.88 : 1)} w={Math.min(w - look.side * 2, 460)} />
        </Animated.View>
      </View>
      <Frame
        page={at}
        n={pages.length}
        ink={look.bar}
        insets={insets}
        onBack={() => go(-1)}
        onDone={onDone}
        foot={
          page.id === "next" ? (
            <Choices tone={tone}>{pill("Next", () => go(1))}</Choices>
          ) : last ? (
            <View style={{ flexDirection: "row", gap: space(1.25), justifyContent: "center" }}>
              {pill(sharing ? "Making it" : "Share", () => setSharing(true), true)}
              {pill("Done", onDone)}
            </View>
          ) : (
            pill(at === 0 ? "Start" : "Next", () => go(1))
          )
        }
      >
        {null}
      </Frame>
      {sharing ? (
        <Picture width={360} height={640} ground={look.ground} name="durus-2026" art={look.still("share", 360, 640)} onDone={() => setSharing(false)}>
          <View style={{ width: 360, height: 640, alignItems: "center", justifyContent: "center", paddingHorizontal: look.side, gap: 8 }}>
            <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: 32, lineHeight: 38, color: tone.ink, textAlign: "center" }}>
              {"My first weeks\nwith Durus"}
            </Text>
            <Text allowFontScaling={false} style={{ fontSize: 16, lineHeight: 22, color: tone.ink, textAlign: "center" }}>
              December 2026
            </Text>
          </View>
        </Picture>
      ) : null}
    </View>
  );
}

function Words({ page, tone, size, w }: { page: Page; tone: Tone; size: number; w: number }) {
  const s = (n: number) => Math.round(n * size);
  const chosen = useWrapped((st) => st.wishes);
  const wishes = NEXT.filter((n) => chosen.includes(n.wish)).map((n) => n.label.toLowerCase());
  const lines = page.id === "share" && wishes.length > 0 ? [`${wishes[0][0].toUpperCase()}${wishes[0].slice(1)}, in sha Allah.`] : page.lines;
  const long = (page.ayahs ?? []).join("").length;
  const ayah = s(long > 110 ? 23 : long > 60 ? 26 : 31);
  return (
    <View style={{ alignSelf: "stretch", alignItems: "center", gap: s(14) }}>
      {page.name ? (
        <Arabic variant="title" allowFontScaling={false} style={{ color: tone.ink, textAlign: "center", fontSize: s(page.name.length > 9 ? 46 : 58), lineHeight: s(page.name.length > 9 ? 86 : 106) }}>
          {page.name}
        </Arabic>
      ) : null}
      {page.ayahs ? (
        <View style={{ alignSelf: "stretch" }}>
          {page.ayahs.map((a, k) => (
            <Text key={k} selectable={false} allowFontScaling={false} style={{ fontFamily: FONTS.quran, fontSize: ayah, lineHeight: Math.round(ayah * 1.95), color: tone.ink, textAlign: "center", writingDirection: "rtl" }}>
              {a}
            </Text>
          ))}
        </View>
      ) : null}
      {page.number ? <Number text={page.number} ink={tone.ink} w={w} max={s(84)} /> : null}
      {page.title ? (
        <Text accessibilityRole="header" allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: s(page.number ? 28 : 33), lineHeight: s(page.number ? 33 : 38), color: tone.ink, textAlign: "center" }}>
          {page.title}
        </Text>
      ) : null}
      {page.words ? (
        <View style={{ alignSelf: "stretch", flexDirection: "row", flexWrap: "wrap", justifyContent: "center", rowGap: s(6) }}>
          {page.words.map((x) => (
            <View key={x.arabic} style={{ width: "50%", alignItems: "center" }}>
              <Text selectable={false} allowFontScaling={false} style={{ fontFamily: FONTS.quran, fontSize: s(27), lineHeight: s(50), color: tone.ink, writingDirection: "rtl", textAlign: "center" }}>
                {x.arabic}
              </Text>
              <Text allowFontScaling={false} style={{ fontSize: s(15.5), lineHeight: s(20), color: tone.ink, textAlign: "center" }}>
                {x.english}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {lines.map((l) => (
        <Text key={l} allowFontScaling={false} style={{ fontSize: s(18.5), lineHeight: s(26), color: tone.ink, textAlign: "center" }}>
          {l}
        </Text>
      ))}
      {page.words ? (
        <Text allowFontScaling={false} style={{ fontSize: 11, lineHeight: 15, color: tone.ink, opacity: 0.75, textAlign: "center" }}>
          {WORDS_ATTRIBUTION}
        </Text>
      ) : null}
    </View>
  );
}
/* "3 hours" on two lines: the number as large as it goes, what it counts under it. */
function Number({ text, ink, w, max }: { text: string; ink: string; w: number; max: number }) {
  const [n, unit] = text.split(" ");
  const size = giant(n, w, max * 1.5);
  return (
    <View accessible accessibilityLabel={text} style={{ alignItems: "center" }}>
      <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: size, lineHeight: Math.round(size * 1.05), color: ink, textAlign: "center" }}>
        {n}
      </Text>
      <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: Math.round(max * 0.5), lineHeight: Math.round(max * 0.6), color: ink, textAlign: "center" }}>
        {unit}
      </Text>
    </View>
  );
}
function Choices({ tone, children }: { tone: Tone; children: ReactNode }) {
  const chosen = useWrapped((st) => st.wishes);
  return (
    <View style={{ alignSelf: "stretch", alignItems: "center", gap: space(1.25) }}>
      {NEXT.map((n) => {
        const on = chosen.includes(n.wish);
        return <Pill key={n.wish} label={n.label} selected={on} onPress={() => (haptics.select(), wish(n.wish))} bg={on ? tone.ink : tone.on} ink={on ? tone.on : tone.ink} />;
      })}
      {children}
    </View>
  );
}
