/* eslint-disable no-restricted-syntax -- painted illustration: cream pills and flower colours drawn on the sky, not UI tokens. */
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

export function GardenHifz({ chosen, toggle, setMany, ayahs }: { chosen: Set<number>; toggle: (n: number) => void; setMany: (ns: number[], on: boolean) => void; ayahs: number }) {
  const theme = useTheme();
  const ink = theme.colors.ink;
  const allAmma = JUZ_AMMA.every((n) => chosen.has(n));
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: space(16) }} showsVerticalScrollIndicator={false}>
      <View style={{ alignItems: "center", gap: space(1), paddingTop: space(1) }}>
        <Text variant="pageTitle" style={{ fontSize: 34, lineHeight: 40, textAlign: "center" }}>
          What have you memorized?
        </Text>
        <Text color="inkSoft" style={{ fontSize: 16, lineHeight: 22, textAlign: "center", maxWidth: 320 }}>
          Each surah you know plants a flower. You can add more later on the Map.
        </Text>
      </View>
      <Animated.View key={`${chosen.size}`} entering={FadeIn.duration(250)} style={{ alignItems: "center", paddingTop: space(2) }}>
        <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 15, color: ink }}>
          {chosen.size ? `${chosen.size} ${chosen.size === 1 ? "surah" : "surahs"}, ${ayahs} ayahs` : "Nothing chosen yet"}
        </Text>
      </Animated.View>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: space(1), paddingTop: space(2) }}>
        <Pill label="Al-Fatiha" ar={SURAHS[0].ar} on={chosen.has(1)} onPress={() => toggle(1)} ink={ink} />
        <Pill label="All of Juz Amma" on={allAmma} onPress={() => setMany(JUZ_AMMA, !allAmma)} ink={ink} />
      </View>
      <Text variant="eyebrow" color="inkSoft" style={{ textAlign: "center", paddingTop: space(3), paddingBottom: space(1.25) }}>
        Juz Amma
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(0.75) }}>
        {JUZ_AMMA.map((n) => (
          <Pill key={n} label={SURAHS[n - 1].en} on={chosen.has(n)} onPress={() => toggle(n)} ink={ink} />
        ))}
      </View>
    </ScrollView>
  );
}

/* The last step: no mushaf map, the counts over the garden they planted. */
export function GardenMap({ surahs, ayahs }: { surahs: number; ayahs: number }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: space(2), paddingBottom: space(14) }}>
      <Text variant="pageTitle" style={{ fontSize: 34, lineHeight: 40, textAlign: "center" }}>
        {surahs ? "Your garden" : "Your garden starts here"}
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
        {surahs ? "A flower for every surah you carry. Each one you keep adds another." : "Every surah you memorize will plant a flower here."}
      </Text>
    </View>
  );
}
