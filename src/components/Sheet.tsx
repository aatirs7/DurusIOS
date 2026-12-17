import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Keyboard, Modal, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  A small sheet that rises from the bottom, sized to what it holds (the
  owner, 14 Dec 2026: a whole page for a small thing is too much). The page
  behind dims; tap the dim, swipe the top of the sheet down, or use the
  sheet's own close button to put it away.

  The card is a solid panel that moves by translateY only, and the dim is a
  plain view on its own layer that may fade. Nothing here is glass, so
  nothing glass ever sits under an animated opacity.

  `head` is the part you can drag: a grab handle is drawn above it. The body
  below is free to scroll, so a drag never fights a scroll.
*/

const OPEN_MS = 280;
const CLOSE_MS = 220;

const useStyles = makeStyles((t) => ({
  scrim: { backgroundColor: t.dark ? "rgba(8,10,16,0.55)" : "rgba(20,30,60,0.28)" },
  wrap: { flex: 1, justifyContent: "flex-end" },
  card: { borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: "hidden" },
  grab: { alignItems: "center", paddingTop: space(1.25), paddingBottom: space(0.75) },
  handle: { width: 36, height: 5, borderRadius: 2.5 },
}));

export function Sheet({
  visible,
  onClose,
  head,
  children,
  background,
  handle,
  maxHeight = 0.86,
  accessibilityLabel,
}: {
  visible: boolean;
  onClose: () => void;
  /* The top of the sheet: a title and a close button. Dragging it down closes. */
  head?: ReactNode;
  children?: ReactNode;
  /* The panel's colour; the app's surface unless a reading tone says otherwise. */
  background?: string;
  /* The grab handle's colour. */
  handle?: string;
  /* The most of the screen the sheet may take; longer content scrolls inside. */
  maxHeight?: number;
  accessibilityLabel?: string;
}) {
  const s = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  /* Stays mounted through the closing slide, then goes. */
  const [mounted, setMounted] = useState(visible);
  const y = useSharedValue(height);
  const dim = useSharedValue(0);
  /* A search box in the sheet: the sheet sits on top of the keyboard rather than behind it. */
  const [kb, setKb] = useState(0);
  useEffect(() => {
    const up = Keyboard.addListener("keyboardWillShow", (e) => setKb(e.endCoordinates.height));
    const down = Keyboard.addListener("keyboardWillHide", () => setKb(0));
    return () => {
      up.remove();
      down.remove();
    };
  }, []);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      y.value = height;
      dim.value = 0;
      y.value = withTiming(0, { duration: OPEN_MS, easing: Easing.out(Easing.cubic) });
      dim.value = withTiming(1, { duration: OPEN_MS });
      return;
    }
    y.value = withTiming(height, { duration: CLOSE_MS, easing: Easing.in(Easing.cubic) });
    dim.value = withTiming(0, { duration: CLOSE_MS });
    const id = setTimeout(() => setMounted(false), CLOSE_MS);
    return () => clearTimeout(id);
    /* Only opening and closing move it; shared values are stable. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, y.value) }] }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value }));

  /* Pull the top of the sheet down to close it; a short pull springs back. Made once, so a
     parent re-drawing mid drag (Recite to find does, ten times a second) never drops it. */
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const drag = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => {
          y.value = Math.max(0, g.dy);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy > 90 || g.vy > 0.9) closeRef.current();
          else y.value = withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) });
        },
        onPanResponderTerminate: () => {
          y.value = withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) });
        },
      }),
    [y],
  );

  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, s.scrim, dimStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>
      <View style={[s.wrap, kb > 0 && { paddingBottom: kb }]} pointerEvents="box-none">
        <Animated.View
          accessibilityViewIsModal
          accessibilityLabel={accessibilityLabel}
          style={[s.card, { backgroundColor: background ?? theme.colors.surface, maxHeight: kb > 0 ? Math.min(height * maxHeight, height - kb - insets.top - space(1)) : height * maxHeight, paddingBottom: kb > 0 ? space(1) : insets.bottom + space(1.5) }, cardStyle]}
        >
          <View {...drag.panHandlers}>
            <View style={s.grab}>
              <View style={[s.handle, { backgroundColor: handle ?? theme.colors.rule }]} />
            </View>
            {head}
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}
