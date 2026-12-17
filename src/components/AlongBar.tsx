import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { LevelRing } from "@/components/LevelRing";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import type { useAlong } from "@/recite/useAlong";
import { RADIUS, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/* The bar while reciting along, and what it found once it ends. The same on the reader and the mushaf. Mounted plainly, never faded. */

export const EYE = "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z";
export const EYE_OFF = "M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.6M6.6 7.6A17 17 0 0 0 2.5 12s3.5 6 9.5 6a9.3 9.3 0 0 0 4.4-1.1";
export const MIC = "M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3.5";

const useStyles = makeStyles(() => ({
  bar: { flexDirection: "row", alignItems: "center", borderRadius: RADIUS.pill, padding: 4, gap: 2, overflow: "hidden" },
  label: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: space(1.75) },
  tool: { minWidth: 40, height: 40, alignItems: "center", justifyContent: "center", paddingHorizontal: space(1.25), borderRadius: RADIUS.pill },
  dot: { width: 8, height: 8, borderRadius: 4 },
}));

export function AlongBar({ along }: { along: ReturnType<typeof useAlong> }) {
  const s = useStyles();
  const theme = useTheme();
  const { r, passage } = along;
  const slips = r.shownMarks.filter((m) => m.kind !== "tajweed").length;
  if (!passage && !along.review) return null;
  if (!passage)
    return (
      <Glass interactive style={s.bar}>
        <View style={[s.label, { flexShrink: 1 }]}>
          <View style={[s.dot, { backgroundColor: slips > 0 ? theme.colors.clay : theme.colors.saffron }]} />
          <Text variant="label" style={{ flexShrink: 1 }}>{along.line}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Done checking" onPress={along.clear} style={s.tool}>
          <Text variant="label" color="lapis">
            Done
          </Text>
        </Pressable>
      </Glass>
    );
  const at = r.word && r.word.surah === passage.surah && Object.keys(r.heard).length > 0 ? r.word.ayah : null;
  return (
    <Glass interactive style={s.bar}>
      <View style={s.label}>
        <LevelRing level={r.level} style={[s.dot, { backgroundColor: theme.colors.lapis }]} base={0.35} gain={0.65} />
        <Text variant="label">{along.ending ? "Checking" : r.phase === "starting" ? "Starting" : at ? `Following you, ${passage.surah}:${at}` : "Start reciting"}</Text>
        {slips > 0 ? <Text variant="label" color="clay">{`${slips} to check`}</Text> : null}
      </View>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel="Hide the page"
        accessibilityState={{ checked: along.hide }}
        onPress={() => {
          haptics.select();
          along.toggleHide();
        }}
        style={[s.tool, along.hide && { backgroundColor: theme.colors.lapis }]}
      >
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Path d={along.hide ? EYE_OFF : EYE} stroke={along.hide ? theme.colors.paper : theme.colors.lapis} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Stop reciting along" onPress={() => void along.stop()} disabled={along.ending} style={s.tool}>
        <Text variant="label" color="lapis">
          Stop
        </Text>
      </Pressable>
    </Glass>
  );
}
