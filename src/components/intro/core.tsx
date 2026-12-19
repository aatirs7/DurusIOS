import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Modal, Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { create } from "zustand";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { usePrayer } from "@/state/prayer";
import { MARGIN, space } from "@/theme/layout";
import { WIDGET_SKIES, withAlpha, type Hex, type WidgetSky } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import type { PrayerProps } from "@/widgets/layouts";
import type { WidgetStyle } from "@/widgets/style";

/*
  Three takes on the widgets announcement (owner, 19 Dec: "3 unique diff
  styled widget announcements ... a statement piece ... preview all 3 on my
  phone"). They share this core so the owner's rules hold in all three:
  it opens on the word itself, it goes at the reader's pace, and Next only
  wakes once a beat has played (the button fills while it does), so a
  quick tap skips nothing. Each film owns its colours, so a light or a
  private look in the app does not put dark words on a dark stage.

  PREVIEW ONLY: nothing opens these but the owner's links in Settings.
*/

export type Film = "stage" | "carry" | "home";
export const FILMS: { key: Film; label: string }[] = [
  { key: "stage", label: "Night stage" },
  { key: "carry", label: "One widget" },
  { key: "home", label: "On the Home Screen" },
];

export const useIntroFilm = create<{ film: Film | null; show: (f: Film) => void; hide: () => void }>()((set) => ({
  film: null,
  show: (film) => set({ film }),
  hide: () => set({ film: null }),
}));

/* The colours a film is drawn in, whatever the app's own look. */
export type Palette = { ink: Hex; soft: Hex; faint: Hex; accent: Hex; button: Hex; buttonInk: Hex; dark: boolean };

/* A few widgets made in the studio, the same in every film. */
export const MADE: WidgetStyle[] = [
  { paint: "forest", accent: "gold", motif: "crescent" },
  { paint: "blush", accent: "rose", blend: "slant", motif: "stars" },
  { paint: "midnight", accent: "blue", motif: "night", arabic: true },
  { paint: "sand", accent: "gold", blend: "solid", motif: "sun", hideList: true, big: true },
  { paint: "teal", accent: "green", blend: "slant", motif: "star" },
  { paint: "lavender", accent: "blue", motif: "hour" },
];

export const ADD_STEPS = ["Press and hold an empty spot on your Home Screen.", "Tap Edit at the top, then Add Widget.", "Search for Durus and pick a size."];
export const LOCK_HOW = "For the Lock Screen: press and hold it, then tap Customize.";

/*
  The moment as it would be with prayer i next: its sky, its name, and a
  countdown that looks alive. For the films that walk the day.
*/
export function momentFor(m: PrayerProps, i: number, now: number): PrayerProps {
  const ahead = [47, 83, 26, 64, 38][i] ?? 40;
  return { ...m, next: i, current: i - 1, nextAt: now + ahead * 60_000 + 17_000, sky: (WIDGET_SKIES[i] ?? WIDGET_SKIES[0]) as PrayerProps["sky"] };
}
export function skyOf(m: PrayerProps): WidgetSky {
  return m.sky as WidgetSky;
}

/* The clock the films show, ticking once a second while open. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/* Timers for a beat, all cleared when the beat changes. */
export function useCues(step: number, cues: Record<number, [number, () => void][]>) {
  const ref = useRef(cues);
  ref.current = cues;
  useEffect(() => {
    const list = ref.current[step] ?? [];
    const ids = list.map(([at, fn]) => setTimeout(fn, at));
    return () => ids.forEach(clearTimeout);
  }, [step]);
}

/* A sequence of steps (beats) at the reader's pace, Next waking once each has played. */
export function useBeats(dwell: number[]) {
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const hide = useIntroFilm((s) => s.hide);
  const hasPlace = usePrayer((s) => !!s.place);
  const last = step === dwell.length - 1;
  useEffect(() => {
    setReady(false);
    const id = setTimeout(() => setReady(true), dwell[step]);
    return () => clearTimeout(id);
  }, [step, dwell]);
  const next = () => {
    if (!ready) return;
    haptics.select();
    if (last) {
      hide();
      if (!hasPlace) router.push("/barakah?setup=prayer" as never);
      return;
    }
    setStep((x) => x + 1);
  };
  const back = () => {
    haptics.select();
    setStep((x) => Math.max(0, x - 1));
  };
  const close = () => {
    haptics.select();
    hide();
  };
  return { step, ready, last, next, back, close, hasPlace, count: dwell.length };
}

/* The page a film sits on: full screen, its own status bar. */
export function FilmPage({ dark, children, background }: { dark: boolean; children: ReactNode; background: ReactNode }) {
  const insets = useSafeAreaInsets();
  const hide = useIntroFilm((s) => s.hide);
  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={hide} statusBarTranslucent>
      <StatusBar style={dark ? "light" : "dark"} />
      <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom + space(1) }} accessibilityViewIsModal>
        <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }}>
          {background}
        </View>
        {children}
      </View>
    </Modal>
  );
}

/* Not now, top right, always there. */
export function NotNow({ p, onPress }: { p: Palette; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Not now" hitSlop={12} onPress={onPress} style={{ minHeight: 44, justifyContent: "center" }}>
      <Text variant="label" style={{ color: p.soft }} maxFontSizeMultiplier={1.15}>
        Not now
      </Text>
    </Pressable>
  );
}

/*
  The foot: Next, which fills from the left while the beat plays and only
  then can be pressed, and Back under it.
*/
export function Foot({ p, b, dwell }: { p: Palette; b: ReturnType<typeof useBeats>; dwell: number[] }) {
  const still = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(v);
    v.value = 0;
    v.value = still ? 1 : withTiming(1, { duration: dwell[b.step], easing: Easing.linear });
  }, [b.step, still, v, dwell]);
  const fill = useAnimatedStyle(() => ({ width: `${v.value * 100}%` }));
  const label = b.last ? (b.hasPlace ? "Got it" : "Set up prayer times") : "Next";
  return (
    <View style={{ paddingHorizontal: MARGIN, gap: space(0.25) }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !b.ready }} disabled={!b.ready} onPress={b.next}>
        <View style={{ minHeight: 54, borderRadius: 27, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(p.button, 0.22) }}>
          <Animated.View style={[{ position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: p.button, opacity: b.ready ? 1 : 0.55 }, fill]} />
          <Text style={{ color: b.ready ? p.buttonInk : p.ink, fontFamily: FONTS.uiMedium, fontSize: 17, textAlign: "center" }} maxFontSizeMultiplier={1.15}>
            {label}
          </Text>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={b.step === 0} onPress={b.back} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
        <Text variant="label" style={{ color: b.step === 0 ? "transparent" : p.soft, textAlign: "center" }} maxFontSizeMultiplier={1.15}>
          Back
        </Text>
      </Pressable>
    </View>
  );
}

/*
  Something arriving in its turn: up from `from` points below, into view,
  from `scale` to its size. Once, never looping.
*/
export function Rise({ delay = 0, children, from = 16, scale = 1, dur = 560, x = 0, style }: { delay?: number; children: ReactNode; from?: number; scale?: number; dur?: number; x?: number; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) v.value = withDelay(delay, withTiming(1, { duration: dur, easing: Easing.out(Easing.cubic) }));
  }, [delay, still, v, dur]);
  const a = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateX: (1 - v.value) * x }, { translateY: (1 - v.value) * from }, { scale: scale + (1 - scale) * v.value }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/*
  A value that runs 0 to `to` over `dur` after `delay`, once, for a beat.
  `fade`: it only crossfades pictures, so it runs with Reduce Motion on
  too (jumping to the end would show only the last picture).
*/
export function useRun(to: number, dur: number, delay = 0, key: unknown = 0, ease: "out" | "inOut" | "linear" = "inOut", fade = false): SharedValue<number> {
  const still = useReducedMotion() && !fade;
  const v = useSharedValue(still ? to : 0);
  useEffect(() => {
    cancelAnimation(v);
    if (still) {
      v.value = to;
      return;
    }
    v.value = 0;
    const easing = ease === "out" ? Easing.out(Easing.cubic) : ease === "linear" ? Easing.linear : Easing.inOut(Easing.cubic);
    v.value = withDelay(delay, withTiming(to, { duration: dur, easing }));
    return () => cancelAnimation(v);
  }, [to, dur, delay, key, still, v, ease]);
  return v;
}

/* One of several pictures stacked in place, each fading in over the one before as `at` moves on. */
export function Layer({ j, at, children, zoom = false }: { j: number; at: SharedValue<number>; children: ReactNode; /* The incoming one settles from a touch larger. */ zoom?: boolean }) {
  const style = useAnimatedStyle(() => {
    const base = Math.floor(at.value);
    const f = at.value - base;
    const o = j === base ? 1 : j === base + 1 ? f : 0;
    const s = zoom && j === base + 1 ? 1.06 - 0.06 * f : 1;
    return { opacity: o, transform: [{ scale: s }] };
  });
  return <Animated.View style={[j === 0 ? null : { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }, style]}>{children}</Animated.View>;
}

/*
  A finger on the screen: a soft disc that moves to a point and presses.
  Moved from the film's cues with go() and tap().
*/
export function useFinger() {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const o = useSharedValue(0);
  const s = useSharedValue(1);
  const ring = useSharedValue(0);
  const go = (tx: number, ty: number, dur = 520) => {
    const e = Easing.inOut(Easing.cubic);
    if (o.value < 0.5) {
      x.value = tx;
      y.value = ty + 30;
      o.value = withTiming(1, { duration: 260 });
      y.value = withTiming(ty, { duration: dur, easing: e });
      return;
    }
    x.value = withTiming(tx, { duration: dur, easing: e });
    y.value = withTiming(ty, { duration: dur, easing: e });
  };
  const tap = (hold = 0) => {
    s.value = withSequence(withTiming(0.82, { duration: 120 }), withDelay(hold, withTiming(1, { duration: 180 })));
    ring.value = 0;
    ring.value = withDelay(hold * 0.4, withTiming(1, { duration: 520 + hold * 0.6, easing: Easing.out(Easing.quad) }));
  };
  const away = () => {
    o.value = withTiming(0, { duration: 260 });
  };
  const reset = () => {
    cancelAnimation(x);
    cancelAnimation(y);
    o.value = 0;
    s.value = 1;
    ring.value = 0;
  };
  return { x, y, o, s, ring, go, tap, away, reset };
}

export function Finger({ f, color, size = 34 }: { f: ReturnType<typeof useFinger>; color: Hex; size?: number }) {
  const disc = useAnimatedStyle(() => ({ opacity: f.o.value, transform: [{ translateX: f.x.value - size / 2 }, { translateY: f.y.value - size / 2 }, { scale: f.s.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: f.o.value * (f.ring.value > 0 && f.ring.value < 1 ? 1 - f.ring.value : 0), transform: [{ translateX: f.x.value - size / 2 }, { translateY: f.y.value - size / 2 }, { scale: 1 + f.ring.value * 1.6 }] }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color }, ring]} />
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: size, height: size, borderRadius: size / 2, backgroundColor: withAlpha(color, 0.42), borderWidth: 1.5, borderColor: withAlpha(color, 0.9) }, disc]} />
    </>
  );
}

/* The Barakah pill that opens the studio, drawn as it looks there. */
export function WidgetsPill({ ink, fill }: { ink: Hex; fill: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, minHeight: 36, borderRadius: 18, borderWidth: 1, borderColor: withAlpha(ink, 0.35), backgroundColor: fill }}>
      <Svg width={15} height={15} viewBox="0 0 24 24">
        <Path d="M5.5 4h5A1.5 1.5 0 0112 5.5v5A1.5 1.5 0 0110.5 12h-5A1.5 1.5 0 014 10.5v-5A1.5 1.5 0 015.5 4zM16 4h2.5A1.5 1.5 0 0120 5.5v13a1.5 1.5 0 01-1.5 1.5H16a1.5 1.5 0 01-1.5-1.5v-13A1.5 1.5 0 0116 4zM5.5 15h5a1.5 1.5 0 011.5 1.5v2a1.5 1.5 0 01-1.5 1.5h-5A1.5 1.5 0 014 18.5v-2A1.5 1.5 0 015.5 15z" stroke={ink} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
      </Svg>
      <Text variant="label" style={{ color: ink }} maxFontSizeMultiplier={1.15}>
        Widgets
      </Text>
    </View>
  );
}

/* A numbered line, the number in a disc. */
export function Point({ n, children, p, on = true }: { n: number; children: string; p: Palette; on?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space(1.25), alignSelf: "stretch", opacity: on ? 1 : 0.4 }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: p.accent }}>
        <Text variant="label" style={{ color: p.buttonInk, textAlign: "center", fontFamily: FONTS.uiMedium }} maxFontSizeMultiplier={1.1}>
          {String(n)}
        </Text>
      </View>
      <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, color: p.ink }} maxFontSizeMultiplier={1.15}>
        {children}
      </Text>
    </View>
  );
}
