import type { ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { LevelRing } from "@/components/LevelRing";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { count } from "@/lib/usage";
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

/*
  Stuck (a friend's ask, 17 Dec): shows the next ayah and nothing more. It
  does not count towards memory. In the bar, held, it shows the whole page.
*/
export function NextAyah({ onPress, onLongPress, style, children }: { onPress: () => void; onLongPress?: () => void; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Show the next ayah"
      accessibilityHint={onLongPress ? "It will not count as memorized. Hold to show the whole page." : "It will not count as memorized."}
      hitSlop={6}
      onPress={() => {
        haptics.select();
        count("recite:peek");
        onPress();
      }}
      onLongPress={
        onLongPress &&
        (() => {
          haptics.hold();
          onLongPress();
        })
      }
      style={style}
    >
      {children}
    </Pressable>
  );
}
export function NextAyahLabel() {
  const theme = useTheme();
  return (
    <>
      <Svg width={17} height={17} viewBox="0 0 24 24">
        <Path d={EYE} stroke={theme.colors.lapis} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
      <Text variant="label" color="lapis">
        Next ayah
      </Text>
    </>
  );
}

/* Arabic with its translation, or Arabic alone: all there is to choose while reciting (owner, 17 Dec). */
function TranslationSwitch({ on, onPress, style }: { on: boolean; onPress: () => void; style: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Translation"
      accessibilityState={{ checked: on }}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={[style, on && { backgroundColor: theme.colors.lapis }]}
    >
      <Svg width={17} height={17} viewBox="0 0 24 24">
        <Path d="M4 6h10M9 6v12M14 12h6M17 12v6" stroke={on ? theme.colors.paper : theme.colors.lapis} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Pressable>
  );
}

export function AlongBar({ along, translation, onTranslation }: { along: ReturnType<typeof useAlong>; /* Given where the page has a translation to show. */ translation?: boolean; onTranslation?: () => void }) {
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
        {translation !== undefined && onTranslation ? <TranslationSwitch on={translation} onPress={onTranslation} style={s.tool} /> : null}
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
      {/* With a count to check and the translation switch, the bar was wider than a 375 or 393 wide
          phone and Stop was cut off at its end: the line may shrink before any button is pushed out. */}
      <View style={[s.label, { flexShrink: 1 }]}>
        <LevelRing level={r.level} style={[s.dot, { backgroundColor: theme.colors.lapis }]} base={0.35} gain={0.65} />
        <Text variant="label" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flexShrink: 1 }}>{along.ending ? "Checking" : r.phase === "starting" ? "Starting" : at ? (along.hide ? `${passage.surah}:${at}` : `Following you, ${passage.surah}:${at}`) : "Start reciting"}</Text>
        {slips > 0 ? <Text variant="label" color="clay">{`${slips} to check`}</Text> : null}
      </View>
      {translation !== undefined && onTranslation ? <TranslationSwitch on={translation} onPress={onTranslation} style={s.tool} /> : null}
      {along.hide ? (
        <NextAyah onPress={along.peek} onLongPress={along.toggleHide} style={[s.tool, { flexDirection: "row", gap: 6, backgroundColor: theme.colors.lapisWash }]}>
          <NextAyahLabel />
        </NextAyah>
      ) : (
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel="Hide the page"
        accessibilityState={{ checked: false }}
        onPress={() => {
          haptics.select();
          along.toggleHide();
        }}
        style={s.tool}
      >
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Path d={EYE_OFF} stroke={theme.colors.lapis} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Pressable>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel="Stop reciting along" onPress={() => void along.stop()} disabled={along.ending} style={s.tool}>
        <Text variant="label" color="lapis">
          Stop
        </Text>
      </Pressable>
    </Glass>
  );
}
