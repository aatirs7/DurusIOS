import { useEffect, useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import type { ReaderView } from "@/state/prefs";
import { RADIUS, space } from "@/theme/layout";
import { useTheme } from "@/theme/useTheme";

/*
  The reader's quick options: what to show, page or verses, recite along.

  Folding it (the owner, 13 Dec 2026) is one glass motion: the bar's right edge
  slides left until only its first bubble is left, and tapping that bubble
  slides it open again. The glass sits behind a clipping view whose width is
  animated; nothing is faded, so the glass always draws.
*/

const PAD = 4;
const BUBBLE = 40;
const H = BUBBLE + PAD * 2;

function Icon({ d, color, size = 18 }: { d: string; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

const VIEWS: { key: ReaderView; label: string }[] = [
  { key: "arabic", label: "Arabic" },
  { key: "translation", label: "Meaning" },
  { key: "wordTranslation", label: "Words" },
];

export function QuickBar({
  view,
  onView,
  showViews,
  flow,
  onFlow,
  onRecite,
  folded,
  onFold,
}: {
  view: ReaderView;
  onView: (v: ReaderView) => void;
  showViews: boolean;
  /* null when the page layout cannot be used (a layer is showing). */
  flow: boolean | null;
  onFlow: () => void;
  onRecite?: () => void;
  folded: boolean;
  onFold: (folded: boolean) => void;
}) {
  const theme = useTheme();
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
    <Animated.View
      style={[
        { height: H, borderRadius: H / 2, overflow: "hidden", alignSelf: full > 0 ? "flex-start" : "center", marginLeft: left },
        clip,
      ]}
    >
      <Glass interactive style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: Math.max(full, H), borderRadius: H / 2, overflow: "hidden" }} />
      {/* Absolutely placed, so it keeps its natural width while the clip narrows. */}
      <View
        onLayout={(e) => {
          const next = Math.ceil(e.nativeEvent.layout.width);
          if (next !== full) setFull(next);
        }}
        style={{ position: "absolute", left: 0, top: 0, height: H, flexDirection: "row", alignItems: "center", padding: PAD, gap: 2 }}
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
        {showViews
          ? VIEWS.map((v) => {
              const on = view === v.key;
              return (
                <Pressable
                  key={v.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    haptics.select();
                    onView(v.key);
                  }}
                  style={[tool, { paddingHorizontal: space(1.5) }, on && { backgroundColor: theme.colors.lapis }]}
                >
                  <Text variant="label" color={on ? "paper" : "ink"}>
                    {v.label}
                  </Text>
                </Pressable>
              );
            })
          : null}
        {flow !== null ? (
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Page view"
            accessibilityState={{ checked: flow }}
            onPress={() => {
              haptics.select();
              onFlow();
            }}
            style={[tool, { width: BUBBLE }, flow && { backgroundColor: theme.colors.lapisWash }]}
          >
            <Icon d="M6 3.5h12v17H6zM9 8h6M9 12h6M9 16h4" color={theme.colors.lapis} />
          </Pressable>
        ) : null}
        {onRecite ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Recite along" onPress={onRecite} style={[tool, { width: BUBBLE }]}>
            <Icon d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3.5" color={theme.colors.lapis} />
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}
