import { Pressable, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { SpeedButton } from "@/components/SpeedButton";
import { SpokenButton } from "@/components/SpokenButton";
import { Text } from "@/components/Text";
import { pauseRecitation, resumeRecitation, stopRecitation, type Recitation } from "@/lib/recitation";
import { RADIUS } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

const useStyles = makeStyles(() => ({
  bar: { height: 44, flexDirection: "row", alignItems: "center", borderRadius: RADIUS.pill, paddingHorizontal: 4, overflow: "hidden" },
  label: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 10, paddingRight: 5, height: 44 },
  tool: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  /* Wide enough for "1.25x". */
  speed: { width: 38 },
  spoken: { width: 34 },
}));

/* The player on the mushaf: where the recitation is, pause and stop, in the place of the buttons that start one. */
export function ListenPill({ at, onPlace }: { at: Recitation; onPlace: () => void }) {
  const s = useStyles();
  const theme = useTheme();
  /* The whole bar has 207 points on a 375 wide phone. */
  const { width } = useWindowDimensions();
  const icon = (d: string, color: string, size: number) => (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
  return (
    <Glass interactive style={s.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Go to ayah ${at.surah}:${Math.max(1, at.ayah)}`} onPress={onPlace} style={s.label}>
        {width < 390 ? null : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.lapis, opacity: at.playing ? 1 : 0.35 }} />}
        <Text variant="label" maxFontSizeMultiplier={1.2}>{`${at.surah}:${Math.max(1, at.ayah)}`}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={at.playing ? "Pause" : "Play"} hitSlop={4} onPress={() => (at.playing ? pauseRecitation() : resumeRecitation())} style={[s.tool, { backgroundColor: theme.colors.lapisWash }]}>
        {icon(at.playing ? "M9 6.5v11M15 6.5v11" : "M8 5.5v13l10.5-6.5z", theme.colors.lapis, 18)}
      </Pressable>
      <SpeedButton soft={theme.colors.inkSoft} on={theme.colors.lapis} style={[s.tool, s.speed]} />
      <SpokenButton short soft={theme.colors.inkSoft} on={theme.colors.lapis} style={[s.tool, s.spoken]} />
      <Pressable accessibilityRole="button" accessibilityLabel="Stop listening" hitSlop={4} onPress={stopRecitation} style={s.tool}>
        {icon("M6 6l12 12M18 6L6 18", theme.colors.inkSoft, 15)}
      </Pressable>
    </Glass>
  );
}
