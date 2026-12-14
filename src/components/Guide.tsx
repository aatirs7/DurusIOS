import { useContext, useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { GUIDES } from "@/components/guides";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { cardTop, measureSpot, padRect, useGuide, visibleSteps, type Gesture, type GuideId, type GuideStep, type Rect as Box } from "@/lib/guide";
import { releaseOverlay } from "@/lib/overlay";
import { usePrefs } from "@/state/prefs";
import { MARGIN, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";
import { COLUMN, TAB_PATHS, WIDE, columnLeft } from "@/theme/web";

/*
  The page guide overlay. It sits over the whole app (tab bar included) and
  dims everything except one real control, cut out with rounded corners; a
  plain card beside it says what the control does, and a soft touch mark
  shows the gesture on the control itself (a tap, two taps, a press and hold,
  a swipe). Skip, or Next through to Done. A tap on the dim also moves on.

  The real page stays underneath, untouched: nothing here redraws it. The
  overlay holds no glass, so fading it in and out is safe (the page's own
  glass is under the dim, never inside an animated opacity).

  The dim is one path with the cutout as a hole (even-odd fill), drawn per
  step: a plain shape that always redraws, where an animated mask might not.
  Between steps the card fades in at its new place.

  Reduce Motion: no fades, and the touch mark stands still.
*/

const PAD = 8;
const MARK = 46;
const EST_CARD = 150;

const useStyles = makeStyles((t) => ({
  card: {
    position: "absolute",
    left: MARGIN,
    right: MARGIN,
    borderRadius: 22,
    padding: space(2.5),
    gap: space(2),
    backgroundColor: t.colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: t.colors.rule,
    shadowColor: t.colors.ink,
    shadowOpacity: t.dark ? 0.4 : 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  line: { fontSize: 17, lineHeight: 24 },
  foot: { flexDirection: "row", alignItems: "center", gap: space(2) },
  dots: { flex: 1, flexDirection: "row", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: t.colors.rule },
  dotOn: { backgroundColor: t.colors.lapis },
  next: { backgroundColor: t.colors.lapis, borderRadius: 999, paddingVertical: space(1), paddingHorizontal: space(2.25) },
  mark: { position: "absolute", width: MARK, height: MARK, borderRadius: MARK / 2, alignItems: "center", justifyContent: "center" },
  ripple: { position: "absolute", width: MARK, height: MARK, borderRadius: MARK / 2, borderWidth: 2, borderColor: t.colors.lapis },
  press: { width: 26, height: 26, borderRadius: 13, backgroundColor: t.colors.lapis },
}));

export function GuideHost() {
  const open = useGuide((st) => st.open);
  const [shown, setShown] = useState<{ id: GuideId; steps: { step: GuideStep; rect: Box }[] } | null>(null);
  const win = useWindowDimensions();

  useEffect(() => {
    if (!open) {
      setShown(null);
      releaseOverlay("guide");
      return;
    }
    let alive = true;
    const steps = GUIDES[open];
    Promise.all(steps.map((st) => measureSpot(st.spot))).then((rects) => {
      if (!alive) return;
      const fit = visibleSteps(steps, rects, win);
      if (fit.length === 0) {
        useGuide.getState().hide();
        return;
      }
      usePrefs.getState().markTipSeen(open);
      setShown({ id: open, steps: fit });
    });
    return () => {
      alive = false;
    };
    /* Measured once per opening; the page underneath does not move while the dim holds it. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!shown || shown.id !== open) return null;
  return <Overlay key={shown.id} steps={shown.steps} onClose={() => useGuide.getState().hide()} />;
}

function Overlay({ steps, onClose }: { steps: { step: GuideStep; rect: Box }[]; onClose: () => void }) {
  const s = useStyles();
  const theme = useTheme();
  const still = useReducedMotion();
  const win = useWindowDimensions();
  const live = useContext(SafeAreaInsetsContext);
  const safe = { top: live?.top ?? 0, bottom: live?.bottom ?? 0 };
  const [i, setI] = useState(0);
  const [cardH, setCardH] = useState(EST_CARD);
  const closing = useRef(false);

  const hole = padRect(steps[i].rect, PAD, win);
  const radius = Math.min(22, hole.height / 2, hole.width / 2);

  /* The whole overlay fades in once and out once. */
  const fade = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) fade.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) });
  }, [still, fade]);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (still) return onClose();
    fade.value = withTiming(0, { duration: 200 });
    setTimeout(onClose, 210);
  };
  const next = () => {
    if (i + 1 >= steps.length) return close();
    haptics.select();
    setI(i + 1);
  };

  const last = i + 1 >= steps.length;
  const top = cardTop(hole, cardH, win, safe);
  const scrim = theme.dark ? "rgba(6,8,14,0.62)" : "rgba(18,26,52,0.40)";

  return (
    <Animated.View style={[StyleSheet.absoluteFill, fadeStyle]} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={next} accessible={false}>
        <Svg width={win.width} height={win.height}>
          <Path d={dimWithHole(win, hole, radius)} fill={scrim} fillRule="evenodd" />
        </Svg>
      </Pressable>

      {steps[i].step.gesture ? <TouchMark key={`mark-${i}`} gesture={steps[i].step.gesture!} at={steps[i].rect} still={still} /> : null}

      <Animated.View
        key={`card-${i}`}
        entering={still ? undefined : FadeIn.duration(260)}
        style={[s.card, { top }, Platform.OS === "web" ? webCardSides(win.width) : null]}
        onLayout={(e) => setCardH(e.nativeEvent.layout.height)}
      >
        <Text style={s.line} accessibilityLiveRegion="polite">
          {steps[i].step.line}
        </Text>
        <View style={s.foot}>
          <View style={s.dots} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: steps.length, now: i + 1 }} accessibilityLabel={`Step ${i + 1} of ${steps.length}`}>
            {steps.length > 1 ? steps.map((_, k) => <View key={k} style={[s.dot, k === i && s.dotOn]} />) : null}
          </View>
          {last ? null : (
            <Pressable accessibilityRole="button" onPress={close} hitSlop={10}>
              <Text variant="label" color="inkSoft">
                Skip
              </Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" onPress={next} hitSlop={6} style={s.next}>
            <Text variant="label" color="paper">
              {last ? "Done" : "Next"}
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/* The whole window, less a rounded hole. */
/*
  Web only: on a wide window the card keeps to the page column (src/theme/web.ts),
  rather than stretching edge to edge.
*/
function webCardSides(winW: number) {
  if (winW < WIDE) return null;
  const path = typeof window === "undefined" ? "" : window.location.pathname;
  const left = columnLeft(winW, TAB_PATHS.includes(path)) + MARGIN;
  return { left, right: undefined, width: Math.min(COLUMN, winW) - 2 * MARGIN };
}

function dimWithHole(win: { width: number; height: number }, h: Box, r: number) {
  const { x, y, width: w, height: ht } = h;
  return [
    `M0 0H${win.width}V${win.height}H0Z`,
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + ht - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + ht}`,
    `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + ht - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`,
  ].join("");
}

/*
  A soft mark on the real control: a dot that presses and a ring that opens
  out. A tap is one press, twice is two quick ones, a hold presses and stays
  while the ring fills, a swipe drags the dot across.
*/
function TouchMark({ gesture, at, still }: { gesture: Gesture; at: Box; still: boolean }) {
  const s = useStyles();
  const press = useSharedValue(still ? 0.5 : 0);
  const ring = useSharedValue(0);
  const slide = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    const ease = Easing.out(Easing.cubic);
    const tapOnce = (pause: number) =>
      withSequence(withTiming(0.55, { duration: 140 }), withTiming(0, { duration: 320, easing: ease }), withDelay(pause, withTiming(0, { duration: 0 })));
    const ringOnce = (pause: number) =>
      withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 460, easing: ease }), withDelay(pause, withTiming(0, { duration: 0 })));
    if (gesture === "tap") {
      press.value = withDelay(400, withRepeat(tapOnce(900), -1));
      ring.value = withDelay(400, withRepeat(ringOnce(900), -1));
    } else if (gesture === "twice") {
      press.value = withDelay(400, withRepeat(withSequence(tapOnce(40), tapOnce(1100)), -1));
      ring.value = withDelay(400, withRepeat(withSequence(ringOnce(40), ringOnce(1100)), -1));
    } else if (gesture === "hold") {
      press.value = withDelay(400, withRepeat(withSequence(withTiming(0.55, { duration: 160 }), withDelay(1100, withTiming(0, { duration: 300 })), withDelay(800, withTiming(0, { duration: 0 }))), -1));
      ring.value = withDelay(400, withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 1260, easing: Easing.inOut(Easing.cubic) }), withTiming(0, { duration: 1100 })), -1));
    } else {
      press.value = withDelay(400, withRepeat(withSequence(withTiming(0.55, { duration: 160 }), withDelay(620, withTiming(0, { duration: 220 })), withDelay(900, withTiming(0, { duration: 0 }))), -1));
      slide.value = withDelay(400, withRepeat(withSequence(withTiming(0, { duration: 160 }), withTiming(1, { duration: 700, easing: Easing.inOut(Easing.cubic) }), withDelay(1120, withTiming(0, { duration: 0 }))), -1));
    }
    return () => {
      cancelAnimation(press);
      cancelAnimation(ring);
      cancelAnimation(slide);
    };
  }, [gesture, still, press, ring, slide]);

  const span = Math.min(90, at.width / 3);
  const dotStyle = useAnimatedStyle(() => ({ opacity: press.value, transform: [{ scale: 0.85 + press.value * 0.3 }] }));
  const swipeStyle = useAnimatedStyle(() => ({ opacity: press.value, transform: [{ translateX: span * (1 - 2 * slide.value) }] }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: 0.6 * (1 - ring.value) * (ring.value > 0 ? 1 : 0), transform: [{ scale: 0.6 + ring.value * 0.9 }] }));

  const cx = at.x + at.width / 2 - MARK / 2;
  const cy = at.y + at.height / 2 - MARK / 2;
  return (
    <View pointerEvents="none" style={[s.mark, { left: cx, top: cy }]}>
      {gesture === "swipe" ? null : <Animated.View style={[s.ripple, ringStyle]} />}
      <Animated.View style={[s.press, gesture === "swipe" ? swipeStyle : dotStyle]} />
    </View>
  );
}
