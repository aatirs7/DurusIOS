import { useEffect, useState, type ComponentProps } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { TajweedDots } from "@/components/TajweedRules";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { nextStep, type ReaderStep } from "@/state/prefs";
import { RADIUS, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import { count } from "@/lib/usage";

/*
  The reader's quick options (the owner, 13 Dec 2026): the features first.
  Recite along, Reveal (recite with the page hidden; each ayah appears as you
  say it), one button that steps through the translation, and the page button.

  Folding it (the owner, 13 Dec 2026) is one glass motion: the bar's right edge
  slides left until only its first bubble is left, and tapping that bubble
  slides it open again. The glass sits behind a clipping view whose width is
  animated; nothing is faded, so the glass always draws.
*/

const PAD = 4;
const BUBBLE = 40;
const H = BUBBLE + PAD * 2;
/* Wide enough for the longest label, so stepping through layers never moves the bar. */
const LAYER_W = 150;

function Icon({ d, color, size = 18 }: { d: string; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/* One tap each, and round again (nextStep in src/state/prefs.ts). */
const LAYERS: { key: ReaderStep; label: string; says: string }[] = [
  { key: "translation", label: "Translation", says: "Translation" },
  { key: "transliteration", label: "Transliteration", says: "Transliteration under each word, with the translation" },
  { key: "words", label: "Word by word", says: "Meaning under each word" },
  { key: "arabic", label: "Arabic", says: "Arabic only" },
];

export function QuickBar({
  view,
  onView,
  showViews,
  flow,
  onFlow,
  tajweed,
  onRecite,
  onReveal,
  folded,
  onFold,
}: {
  view: ReaderStep;
  onView: (v: ReaderStep) => void;
  showViews: boolean;
  /* The flowing page is showing: Arabic alone, whatever the translation is set to. The page button goes to it, then the mushaf, then back. */
  flow: boolean;
  onFlow: () => void;
  /* The flowing page's tajweed colours: dots left of the page button, as on the mushaf (owner, 17 Dec). */
  tajweed?: { on: boolean; palette: ComponentProps<typeof TajweedDots>["palette"]; onPress: () => void };
  onRecite?: () => void;
  onReveal?: () => void;
  folded: boolean;
  onFold: (folded: boolean) => void;
}) {
  const theme = useTheme();
  const now = LAYERS.find((l) => l.key === (flow ? "arabic" : view))!;
  const on = now.key !== "arabic";
  const { width: screen } = useWindowDimensions();
  const [full, setFull] = useState(0);
  const closed = H;
  const w = useSharedValue(folded ? closed : 0);

  useEffect(() => {
    if (full === 0) return;
    const to = folded ? closed : full;
    if (w.value === 0) w.value = to;
    else w.value = withTiming(to, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [folded, full, closed, w]);

  const clip = useAnimatedStyle(() => (w.value > 0 ? { width: w.value } : {}));

  const tool = { height: BUBBLE, borderRadius: RADIUS.pill, flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const };

  /* The open bar is centred; folding keeps its left edge where it was. */
  const left = full > 0 ? Math.max(space(1), (screen - full) / 2) : undefined;

  return (
    /* Plain glass again (the owner, 13 Dec 2026: the blue tint looked muddy). In
       light mode it stands off the paper with a soft shadow, a brighter base
       and a hairline edge, like the floating buttons at the top. */
    <Animated.View
      style={[
        { height: H, borderRadius: H / 2, alignSelf: full > 0 ? "flex-start" : "center", marginLeft: left },
        theme.dark ? null : { shadowColor: "#1E356F", shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
        clip,
      ]}
    >
    <View
      style={{
        flex: 1,
        borderRadius: H / 2,
        overflow: "hidden",
        borderWidth: theme.dark ? 0 : 1,
        borderColor: withAlpha(theme.colors.ink, 0.07),
        backgroundColor: theme.dark ? undefined : withAlpha(theme.colors.surface, 0.6),
      }}
    >
      <Glass interactive style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: Math.max(full, H), borderRadius: H / 2, overflow: "hidden" }} />
      {/* Laid out in a screen-wide box, so the row keeps its natural width while
          the clip narrows (a squeezed row re-centred the bar and slid the bubble). */}
      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, top: 0, height: H, width: screen, flexDirection: "row", alignItems: "flex-start" }}>
      <View
        onLayout={(e) => {
          const next = Math.ceil(e.nativeEvent.layout.width);
          if (next !== full) setFull(next);
        }}
        style={{ height: H, flexDirection: "row", alignItems: "center", padding: PAD, gap: 2 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={folded ? "Show reading options" : "Fold the options away"}
          onPress={() => {
            haptics.select();
            onFold(!folded);
          }}
          style={[tool, { width: BUBBLE, backgroundColor: folded ? "transparent" : theme.colors.lapisWash }]}
        >
          <Icon d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4" color={theme.colors.lapis} size={20} />
        </Pressable>
        {onRecite ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Recite along" onPress={onRecite} style={[tool, { width: BUBBLE }]}>
            <Icon d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3.5" color={theme.colors.lapis} />
          </Pressable>
        ) : null}
        {onReveal ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reveal: recite with the page hidden"
            onPress={onReveal}
            style={[tool, { paddingHorizontal: space(1.25), gap: 6 }]}
          >
            <Icon d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.6M6.6 7.6A17 17 0 0 0 2.5 12s3.5 6 9.5 6a9.3 9.3 0 0 0 4.4-1.1" color={theme.colors.lapis} />
            <Text variant="label">Reveal</Text>
          </Pressable>
        ) : null}
        {showViews ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${now.says}. Tap for ${LAYERS.find((l) => l.key === nextStep(now.key))!.says.toLowerCase()}`}
            onPress={() => {
              haptics.select();
              const next = nextStep(now.key);
              count(`layer:${next}`);
              onView(next);
            }}
            style={[tool, { width: flow ? BUBBLE : LAYER_W, gap: 6 }, on && { backgroundColor: theme.colors.lapis }]}
          >
            <Icon d="M4 6h10M9 6v12M14 12h6M17 12v6" color={on ? theme.colors.paper : theme.colors.lapis} size={16} />
            {/* Only its sign on the flowing page, which has one more button. */}
            {flow ? null : (
              <Text variant="label" color={on ? "paper" : "ink"}>
                {now.label}
              </Text>
            )}
          </Pressable>
        ) : null}
        {flow && tajweed ? (
          <Pressable accessibilityRole="switch" accessibilityLabel="Tajweed colours" accessibilityState={{ checked: tajweed.on }} onPress={tajweed.onPress} style={[tool, { width: BUBBLE }]}>
            <TajweedDots on={tajweed.on} palette={tajweed.palette} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={flow ? "Flowing page. Tap for the mushaf pages" : "Ayah by ayah. Tap for the flowing page"}
          accessibilityState={{ checked: flow }}
          onPress={() => {
            haptics.select();
            onFlow();
          }}
          style={[tool, { width: BUBBLE }, flow && { backgroundColor: theme.colors.lapisWash }]}
        >
          <Icon d="M6 3.5h12v17H6zM9 8h6M9 12h6M9 16h4" color={theme.colors.lapis} />
        </Pressable>
      </View>
      </View>
    </View>
    </Animated.View>
  );
}
