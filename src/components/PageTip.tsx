import * as Router from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { haptics } from "@/lib/haptics";
import { useGuide, type GuideId } from "@/lib/guide";
import { claimOverlay } from "@/lib/overlay";
import { usePrefs } from "@/state/prefs";
import { useTheme } from "@/theme/useTheme";

/*
  First visits. The first time a page opens, once it has settled, its guide
  walks through the real page (src/components/Guide.tsx). The "?" in the top
  bar plays it again any time. Settings > Show tips again (resetTips) makes
  every page show its guide on the next visit.

  Only while the page is focused, not once typing has started, and never over
  another card: the offline question takes turns with it through
  claimOverlay. Leaving the page puts its guide away.
*/

export type TipId = GuideId;

/* Long enough for the page to finish arriving before anything covers it. */
const SETTLE_MS = 1200;
const RETRY_MS = 1500;

/* expo-router's focus hook; a no-op where a test stands the router in. */
const useFocus: (cb: () => void | (() => void)) => void =
  (Router as { useFocusEffect?: (cb: () => void | (() => void)) => void }).useFocusEffect ?? (() => {});

export function PageTip({ id }: { id: TipId }) {
  const hydrated = usePrefs((st) => st._hydrated);
  const seen = usePrefs((st) => (st.tipsSeen ?? []).includes(id));
  const [focused, setFocused] = useState(false);

  useFocus(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
        if (useGuide.getState().open === id) useGuide.getState().hide();
      };
    }, [id]),
  );

  useEffect(() => {
    if (!hydrated || seen || !focused) return;
    const tryOpen = () => {
      /* Already typing: the page is in use, so it waits for the next visit. */
      if (Keyboard.isVisible?.()) return;
      if (useGuide.getState().open === null && claimOverlay("guide")) useGuide.getState().show(id);
      else timer = setTimeout(tryOpen, RETRY_MS);
    };
    let timer = setTimeout(tryOpen, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [hydrated, seen, focused, id]);

  return null;
}

/* Plays a page's guide again: a flat "?" for the top bar, or a glass round one for the reader's header. */
export function GuideButton({ id, round = false, size = 44 }: { id: TipId; round?: boolean; size?: number }) {
  const theme = useTheme();
  const play = () => {
    haptics.select();
    Keyboard.dismiss();
    claimOverlay("guide");
    useGuide.getState().show(id);
  };
  const glyph = (
    <Svg width={round ? 20 : 19} height={round ? 20 : 19} viewBox="0 0 24 24" fill="none">
      {round ? null : <Circle cx={12} cy={12} r={9} stroke={theme.colors.lapis} strokeWidth={1.6} />}
      <Path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6" stroke={round ? theme.colors.ink : theme.colors.lapis} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={12} cy={16.9} r={1} fill={round ? theme.colors.ink : theme.colors.lapis} />
    </Svg>
  );
  if (round) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel="How this page works" hitSlop={(44 - size) / 2} onPress={play}>
        <Glass interactive style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          {glyph}
        </Glass>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="How this page works"
      onPress={play}
      hitSlop={4}
      style={({ pressed }) => ({ width: 32, height: 40, alignItems: "center", justifyContent: "center", opacity: pressed ? 1 : 0.7 })}
    >
      <View>{glyph}</View>
    </Pressable>
  );
}
