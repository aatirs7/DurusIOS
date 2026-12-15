/* eslint-disable no-restricted-syntax -- painted illustration: cream pills and flower colours drawn on the sky, not UI tokens. */
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import Svg, { Circle, Ellipse } from "react-native-svg";

import { Text } from "@/components/Text";
import { SURAHS } from "@/quran/tanzil";
import { space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { FONTS, arabicStyles } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";

/*
  The garden versions of "What have you memorized?" and "Your map" (owner,
  13 Dec: the grid of surah tiles looked bad on the sky, and the grey mushaf
  map could not be seen). Surahs are small cream pills that flow like words;
  a chosen one gets a flower and fills in. Each surah chosen plants one flower
  in the meadow at the foot of the screen (FlowerBackdrop `count`), so the
  last step shows the garden you planted.
*/

const CREAM = "#FBF7EE";
const JUZ_AMMA = Array.from({ length: 37 }, (_, i) => 78 + i);

function Bud({ on, color }: { on: boolean; color: string }) {
  return (
    <Svg width={14} height={14} viewBox="-7 -7 14 14">
      {[0, 72, 144, 216, 288].map((a) => (
        <Ellipse key={a} cx={0} cy={-3.4} rx={2.4} ry={3.4} fill={on ? color : "none"} stroke={color} strokeWidth={on ? 0 : 0.9} transform={`rotate(${a})`} />
      ))}
      <Circle r={1.6} fill={on ? "#E39A2E" : color} />
    </Svg>
  );
}

function Pill({ label, ar, on, onPress, ink }: { label: string; ar?: string; on: boolean; onPress: () => void; ink: string }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} hitSlop={4}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          height: 34,
          paddingHorizontal: space(1.25),
          borderRadius: 17,
          backgroundColor: withAlpha(CREAM, on ? 0.92 : 0.38),
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: withAlpha(CREAM, 0.95),
        }}
      >
        {/* A chosen pill is near solid cream, so its text is always the dark ink, in either theme. */}
        <Bud on={on} color={on ? "#8B7BD8" : ink} />
        <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: on ? "#16202E" : ink }}>{label}</Text>
        {ar ? <Text style={[arabicStyles.inline, { fontSize: 15, lineHeight: 24, color: on ? "#16202E" : ink, opacity: 0.7 }]}>{ar}</Text> : null}
      </View>
    </Pressable>
  );
}

/* A few honest starting points instead of 38 buttons (owner, 13 Dec: so many options looked cluttered). */
const PRESETS: { key: string; title: string; sub: string; surahs: number[] }[] = [
  { key: "none", title: "Not yet", sub: "Start fresh, mark surahs as you learn them", surahs: [] },
  { key: "fatiha", title: "Al-Fatiha", sub: "The opening", surahs: [1] },
  { key: "short", title: "Al-Fatiha and the short surahs", sub: "Ad-Duha to An-Nas", surahs: [1, ...Array.from({ length: 22 }, (_, i) => 93 + i)] },
  { key: "amma", title: "All of Juz Amma", sub: "With Al-Fatiha", surahs: [1, ...JUZ_AMMA] },
];
const ayahsOf = (ns: number[]) => ns.reduce((n, x) => n + (SURAHS[x - 1]?.ayahs ?? 0), 0);
const same = (a: Set<number>, b: number[]) => a.size === b.length && b.every((n) => a.has(n));

function Option({ title, sub, count, on, onPress, ink, soft }: { title: string; sub: string; count: string; on: boolean; onPress: () => void; ink: string; soft: string }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={title} onPress={onPress}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: space(1.5),
          paddingVertical: space(1.5),
          paddingHorizontal: space(2),
          borderRadius: 20,
          backgroundColor: withAlpha(CREAM, on ? 0.92 : 0.38),
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: withAlpha(CREAM, 0.95),
        }}
      >
        <Bud on={on} color={on ? "#8B7BD8" : ink} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 16, color: on ? "#16202E" : ink }}>{title}</Text>
          <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 13, color: on ? "#4C5868" : soft }}>{sub}</Text>
        </View>
        {count ? <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 12, color: on ? "#4C5868" : soft }}>{count}</Text> : null}
      </View>
    </Pressable>
  );
}

export function GardenHifz({ chosen, toggle, replace, ayahs }: { chosen: Set<number>; toggle: (n: number) => void; replace: (ns: number[]) => void; ayahs: number }) {
  const theme = useTheme();
  const ink = theme.colors.ink;
  const soft = theme.colors.inkSoft;
  const preset = PRESETS.find((x) => same(chosen, x.surahs))?.key;
  const [each, setEach] = useState(false);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: space(16), gap: space(1.25) }} showsVerticalScrollIndicator={false}>
      <View style={{ alignItems: "center", gap: space(1), paddingTop: space(1), paddingBottom: space(1.5) }}>
        <Text variant="pageTitle" style={{ fontSize: 34, lineHeight: 40, textAlign: "center" }}>
          What have you memorized?
        </Text>
        <Text color="inkSoft" style={{ fontSize: 16, lineHeight: 22, textAlign: "center", maxWidth: 320 }}>
          Pick the closest. You can mark exactly what you know on the Map later.
        </Text>
      </View>
      {PRESETS.map((x) => (
        <Option
          key={x.key}
          title={x.title}
          sub={x.sub}
          count={x.surahs.length ? `${x.surahs.length} ${x.surahs.length === 1 ? "surah" : "surahs"}, ${ayahsOf(x.surahs)} ayahs` : ""}
          on={preset === x.key}
          onPress={() => replace(x.surahs)}
          ink={ink}
          soft={soft}
        />
      ))}
      {!preset && chosen.size ? (
        <Animated.View entering={FadeIn.duration(250)} style={{ alignItems: "center", paddingTop: space(0.5) }}>
          <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 14, color: ink }}>{`Your own pick: ${chosen.size} ${chosen.size === 1 ? "surah" : "surahs"}, ${ayahs} ayahs`}</Text>
        </Animated.View>
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => setEach((v) => !v)} style={{ alignSelf: "center", paddingVertical: space(1.25) }}>
        <Text color="lapis">{each ? "Hide the list" : "Choose surah by surah"}</Text>
      </Pressable>
      {each ? (
        <Animated.View entering={FadeIn.duration(300)} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(0.75) }}>
          {[1, ...JUZ_AMMA].map((n) => (
            <Pill key={n} label={SURAHS[n - 1].en} on={chosen.has(n)} onPress={() => toggle(n)} ink={ink} />
          ))}
        </Animated.View>
      ) : null}
    </ScrollView>
  );
}

/* The last step: no mushaf map, the counts over the garden they planted. */
export function GardenMap({ surahs, ayahs }: { surahs: number; ayahs: number }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: space(2), paddingBottom: space(14) }}>
      <Text variant="pageTitle" style={{ fontSize: 34, lineHeight: 40, textAlign: "center" }}>
        {surahs ? "What you carry" : "Your map starts here"}
      </Text>
      {surahs ? (
        <View style={{ flexDirection: "row", gap: space(5), paddingTop: space(1) }}>
          {[
            [surahs, surahs === 1 ? "Surah memorized" : "Surahs memorized"],
            [ayahs, "Ayahs memorized"],
          ].map(([n, l]) => (
            <View key={String(l)} style={{ alignItems: "center" }}>
              <Text variant="numeral" style={{ fontSize: 56, lineHeight: 62, color: theme.colors.ink }}>{`${n}`}</Text>
              <Text variant="label" color="inkSoft">
                {String(l)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text color="inkSoft" style={{ fontSize: 16, lineHeight: 22, textAlign: "center", maxWidth: 300 }}>
        {surahs ? "Recite each one once from memory on the Progress tab to add it to your map." : "Mark surahs on the Progress tab as you memorize them."}
      </Text>
    </View>
  );
}
