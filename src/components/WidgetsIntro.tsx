import { router } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Modal, Pressable, useWindowDimensions, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { create } from "zustand";

import { Breath } from "@/components/Breath";
import { GlassButton } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { usePrayer } from "@/state/prayer";
import { MARGIN, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";
import { MockLock, MockMedium, MockSky, MockSmall, mockDressed, mockMoment, mockSky } from "@/widgets/Mock";
import { customSky, designFor, type WidgetStyle } from "@/widgets/style";

/*
  The widgets, introduced on a whole screen (owner, 19 Dec), redone after
  the owner found the first one skipped too easily, moved at odd times and
  did not say what was going on.

  Now it goes at the reader's pace, one step at a time, and never moves by
  itself. Each step plays (a bar at the top fills while it does) and only
  then can Next be pressed, so nothing is skipped by a quick tap. It opens
  like a product film (owner: "like an apple ad ... introducing widgets"):
  the word itself, large, with widgets arriving under it. Then each step
  says one thing: what a widget is, what each part of it means, the sizes,
  the widget studio and where to find it, the Lock Screen, and how to add
  one.

  PREVIEW ONLY for now: nothing opens this by itself. The owner opens it
  from Settings (GiftLinks, shown to the giver alone).
*/

export const useWidgetsIntro = create<{ open: boolean; show: () => void; hide: () => void }>()((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

const STEPS = 7;
/* How long each step plays before Next can be pressed. The first is the opening. */
export const DWELL_MS = [3600, 2200, 3400, 2400, 3200, 2200, 2600];

/* A few widgets made in the studio, shown one after another on its step. */
const MADE: WidgetStyle[] = [
  { paint: "forest", accent: "gold", motif: "crescent" },
  { paint: "blush", accent: "rose", blend: "slant", motif: "stars" },
  { paint: "midnight", accent: "blue", motif: "night", arabic: true },
  { paint: "sand", accent: "gold", blend: "solid", motif: "sun", hideList: true, big: true },
];

const useStyles = makeStyles((t) => ({
  page: { flex: 1, backgroundColor: t.colors.paper },
  top: { flexDirection: "row", alignItems: "center", gap: space(1.5), paddingHorizontal: MARGIN, paddingTop: space(1.5), minHeight: 44 },
  bars: { flex: 1, flexDirection: "row", gap: 5 },
  bar: { flex: 1, height: 4, borderRadius: 2, overflow: "hidden", backgroundColor: withAlpha(t.colors.ink, 0.12) },
  fill: { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: t.colors.lapis },
  head: { paddingHorizontal: MARGIN, alignItems: "center", gap: space(0.75), paddingTop: space(2.5) },
  title: { textAlign: "center", fontSize: 28, lineHeight: 34 },
  body: { textAlign: "center", fontSize: 17, lineHeight: 24 },
  stage: { flex: 1, alignItems: "center", justifyContent: "center", gap: space(2), paddingHorizontal: MARGIN },
  foot: { paddingHorizontal: MARGIN, gap: space(0.5) },
  back: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  point: { flexDirection: "row", alignItems: "center", gap: space(1.25), alignSelf: "stretch" },
  num: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapis },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, minHeight: 36, borderRadius: 18, borderWidth: 1, borderColor: withAlpha(t.colors.lapis, 0.4), backgroundColor: withAlpha(t.colors.paper, 0.8) },
}));

/* One segment of the bar at the top: full for steps done, filling for this one, empty for those ahead. */
function Segment({ i, step, still }: { i: number; step: number; still: boolean }) {
  const s = useStyles();
  const v = useSharedValue(i < step ? 1 : 0);
  useEffect(() => {
    cancelAnimation(v);
    if (i < step) v.value = 1;
    else if (i > step) v.value = 0;
    else if (still) v.value = 1;
    else {
      v.value = 0;
      v.value = withTiming(1, { duration: DWELL_MS[i], easing: Easing.linear });
    }
  }, [i, step, still, v]);
  const style = useAnimatedStyle(() => ({ width: `${v.value * 100}%` }));
  return (
    <View style={s.bar}>
      <Animated.View style={[s.fill, style]} />
    </View>
  );
}

/* Something on a step arriving in its turn: up a little, and into view. */
function Rise({ delay, still, children, grow = false, slow = false }: { delay: number; still: boolean; children: ReactNode; /* Comes up from a little smaller. */ grow?: boolean; slow?: boolean }) {
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) v.value = withDelay(delay, withTiming(1, { duration: slow ? 1100 : 520, easing: Easing.out(Easing.cubic) }));
  }, [delay, still, v, slow]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * (grow ? 8 : 16) }, { scale: grow ? 0.86 + 0.14 * v.value : 1 }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/* One of several pictures stacked in place, each fading in over the one before as the count moves on. */
function Layer({ j, at, children }: { j: number; at: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const base = Math.floor(at.value);
    return { opacity: j === base ? 1 : j === base + 1 ? at.value - base : 0 };
  });
  return <Animated.View style={[j === 0 ? null : { position: "absolute", left: 0, top: 0 }, style]}>{children}</Animated.View>;
}

function Point({ n, children }: { n: number; children: string }) {
  const s = useStyles();
  return (
    <View style={s.point}>
      <View style={s.num}>
        <Text variant="label" color="paper" maxFontSizeMultiplier={1.1} style={{ textAlign: "center", fontFamily: FONTS.uiMedium }}>
          {String(n)}
        </Text>
      </View>
      <Text style={{ flex: 1, fontSize: 16, lineHeight: 22 }} maxFontSizeMultiplier={1.15}>
        {children}
      </Text>
    </View>
  );
}

export function WidgetsIntro() {
  const open = useWidgetsIntro((st) => st.open);
  if (!open) return null;
  return <Shown />;
}

function Shown() {
  const s = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const hide = useWidgetsIntro((st) => st.hide);
  const hasPlace = usePrayer((st) => !!st.place);
  const sharedLook = usePrayer((st) => st.widgetLook ?? null);
  const sharedStyle = usePrayer((st) => st.widgetStyle ?? null);
  const designs = usePrayer((st) => st.widgetDesigns ?? null);

  const [step, setStep] = useState(0);
  /* Next comes alive once the step has played. */
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [marks, setMarks] = useState<number[]>([0, 0, 0, 0, 0]);
  const made = useSharedValue(0);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setReady(false);
    const id = setTimeout(() => setReady(true), DWELL_MS[step]);
    return () => clearTimeout(id);
  }, [step]);

  /* On the step about the parts, the dots are marked as the third point arrives, as a tap on the widget does. */
  useEffect(() => {
    setMarks([0, 0, 0, 0, 0]);
    if (step !== 2) return;
    const a = setTimeout(() => setMarks([1, 0, 0, 0, 0]), 2500);
    const b = setTimeout(() => setMarks([1, 1, 0, 0, 0]), 3000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [step]);

  /* On the studio's step, the made widgets follow one another, slowly. */
  useEffect(() => {
    cancelAnimation(made);
    made.value = 0;
    if (step !== 4 || still) return;
    made.value = withRepeat(withTiming(MADE.length, { duration: MADE.length * 1800, easing: Easing.inOut(Easing.quad) }), -1, false);
    return () => cancelAnimation(made);
  }, [step, still, made]);

  const m = mockMoment(now);
  const wide = designFor("wide", designs, sharedLook, sharedStyle);
  const tiny = designFor("small", designs, sharedLook, sharedStyle);
  const arch = designFor("sky", designs, sharedLook, sharedStyle);
  const w = Math.max(240, Math.min(width - MARGIN * 2, 340, (height - insets.top - insets.bottom - 380) * 2));
  const small = (w - 12) / 2;
  const last = step === STEPS - 1;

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

  const WORDS: { eyebrow: string; title: string; body: string }[] = [
    { eyebrow: "", title: "Introducing widgets", body: "" },
    { eyebrow: "Prayer times", title: "Right on your Home Screen", body: "A widget is a small window of Durus that sits on your Home Screen and keeps itself up to date." },
    { eyebrow: "Reading it", title: "What it tells you", body: "Everything updates by itself through the day." },
    { eyebrow: "Sizes", title: "Small, wide or large", body: "Pick the one that fits your Home Screen. The Prayer sky shows the next prayer's name in Arabic." },
    { eyebrow: "Widget studio", title: "Make it yours", body: "Choose colors, a background effect, a crescent or stars, and what each widget shows." },
    { eyebrow: "Lock Screen", title: "There before you unlock", body: "The next prayer by the clock, as a card, or in a small circle." },
    { eyebrow: "Add one", title: "It takes ten seconds", body: hasPlace ? "Your city is set, so the times are ready." : "Set your city first, so the times are yours." },
  ];
  const words = WORDS[step];

  /* The opening: the word, large, and widgets arriving under it. */
  const opening = (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space(4), paddingHorizontal: MARGIN }}>
      <View style={{ alignItems: "center", gap: space(0.5) }}>
        <Rise delay={250} still={still}>
          <Text color="inkSoft" style={{ textAlign: "center", fontSize: 20, lineHeight: 26 }} maxFontSizeMultiplier={1.1}>
            Introducing
          </Text>
        </Rise>
        <Rise delay={700} still={still} grow slow>
          <Text accessibilityRole="header" style={{ textAlign: "center", fontFamily: FONTS.uiMedium, fontSize: 64, lineHeight: 72, letterSpacing: -1.5 }} maxFontSizeMultiplier={1}>
            Widgets
          </Text>
        </Rise>
        <Rise delay={1500} still={still}>
          <Text color="lapis" style={{ textAlign: "center", fontSize: 20, lineHeight: 26, fontFamily: FONTS.uiMedium }} maxFontSizeMultiplier={1.1}>
            for Durus.
          </Text>
        </Rise>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12 }}>
        <Rise delay={2100} still={still} grow slow>
          <MockSmall m={mockDressed(m, MADE[0])} sky={customSky(MADE[0])} now={now} w={small * 0.82} marks={[1, 1, 0, 0, 0]} style={MADE[0]} />
        </Rise>
        <Rise delay={2400} still={still} grow slow>
          <MockSky m={m} sky={mockSky(m, arch.look, arch.style)} now={now} w={small} style={arch.style} />
        </Rise>
        <Rise delay={2700} still={still} grow slow>
          <MockSmall m={mockDressed(m, MADE[1])} sky={customSky(MADE[1])} now={now} w={small * 0.82} marks={[1, 0, 0, 0, 0]} style={MADE[1]} />
        </Rise>
      </View>
    </View>
  );

  const stage = (() => {
    if (step === 1) {
      return (
        <Rise delay={150} still={still}>
          <MockMedium m={mockDressed(m, wide.style)} sky={mockSky(m, wide.look, wide.style)} now={now} w={w} marks={[0, 0, 0, 0, 0]} style={wide.style} />
        </Rise>
      );
    }
    if (step === 2) {
      return (
        <>
          <Rise delay={0} still={still}>
            <MockMedium m={mockDressed(m, wide.style)} sky={mockSky(m, wide.look, wide.style)} now={now} w={w} marks={marks} style={wide.style} />
          </Rise>
          <View style={{ width: w, gap: space(1.25) }}>
            <Rise delay={400} still={still}>
              <Point n={1}>The next prayer, and a countdown to it.</Point>
            </Rise>
            <Rise delay={1300} still={still}>
              <Point n={2}>{"Today's five prayer times."}</Point>
            </Rise>
            <Rise delay={2200} still={still}>
              <Point n={3}>Tap a dot to mark a prayer as prayed, right from the widget.</Point>
            </Rise>
          </View>
        </>
      );
    }
    if (step === 3) {
      return (
        <View style={{ alignItems: "center", gap: 12 }}>
          <Rise delay={100} still={still}>
            <MockMedium m={mockDressed(m, wide.style)} sky={mockSky(m, wide.look, wide.style)} now={now} w={w} marks={[1, 1, 0, 0, 0]} style={wide.style} />
          </Rise>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Rise delay={700} still={still}>
              <MockSmall m={mockDressed(m, tiny.style)} sky={mockSky(m, tiny.look, tiny.style)} now={now} w={small} marks={[1, 1, 0, 0, 0]} style={tiny.style} />
            </Rise>
            <Rise delay={1300} still={still}>
              <MockSky m={m} sky={mockSky(m, arch.look, arch.style)} now={now} w={small} style={arch.style} />
            </Rise>
          </View>
        </View>
      );
    }
    if (step === 4) {
      return (
        <>
          <Rise delay={100} still={still}>
            <View>
              {[...MADE, MADE[0]].map((st, j) => (
                <Layer key={j} j={j} at={made}>
                  <MockMedium m={mockDressed(m, st)} sky={customSky(st)} now={now} w={w} marks={[1, 1, 0, 0, 0]} style={st} />
                </Layer>
              ))}
            </View>
          </Rise>
          <Rise delay={1400} still={still}>
            <View style={{ alignItems: "center", gap: space(1) }}>
              <Text color="inkSoft" style={{ textAlign: "center" }}>
                Find it on Barakah: tap
              </Text>
              {/* The Barakah pill as it looks there. */}
              <View style={s.pill}>
                <Svg width={15} height={15} viewBox="0 0 24 24">
                  <Path d="M5.5 4h5A1.5 1.5 0 0112 5.5v5A1.5 1.5 0 0110.5 12h-5A1.5 1.5 0 014 10.5v-5A1.5 1.5 0 015.5 4zM16 4h2.5A1.5 1.5 0 0120 5.5v13a1.5 1.5 0 01-1.5 1.5H16a1.5 1.5 0 01-1.5-1.5v-13A1.5 1.5 0 0116 4zM5.5 15h5a1.5 1.5 0 011.5 1.5v2a1.5 1.5 0 01-1.5 1.5h-5A1.5 1.5 0 014 18.5v-2A1.5 1.5 0 015.5 15z" stroke={theme.colors.lapis} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
                </Svg>
                <Text variant="label" color="lapis">
                  Widgets
                </Text>
              </View>
            </View>
          </Rise>
        </>
      );
    }
    if (step === 5) {
      return (
        <Rise delay={150} still={still}>
          <MockLock m={m} now={now} w={w} h={w * 0.62} style={sharedStyle} />
        </Rise>
      );
    }
    return (
      <View style={{ width: w, gap: space(1.75) }}>
        <Rise delay={100} still={still}>
          <Point n={1}>Press and hold an empty spot on your Home Screen.</Point>
        </Rise>
        <Rise delay={700} still={still}>
          <Point n={2}>Tap Edit at the top, then Add Widget.</Point>
        </Rise>
        <Rise delay={1300} still={still}>
          <Point n={3}>Search for Durus and pick a size.</Point>
        </Rise>
        <Rise delay={1900} still={still}>
          <Text color="inkSoft" style={{ textAlign: "center" }}>
            For the Lock Screen: press and hold it, then tap Customize.
          </Text>
        </Rise>
      </View>
    );
  })();

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={hide} statusBarTranslucent>
      <View style={[s.page, { paddingTop: insets.top, paddingBottom: insets.bottom + space(1.5) }]} accessibilityViewIsModal>
        <Breath calm frost />
        <View style={s.top}>
          <View style={s.bars} accessibilityLabel={`Step ${step + 1} of ${STEPS}`}>
            {Array.from({ length: STEPS }, (_, i) => (
              <Segment key={i} i={i} step={step} still={still} />
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Not now"
            hitSlop={10}
            onPress={() => {
              haptics.select();
              hide();
            }}
          >
            <Text variant="label" color="inkSoft">
              Not now
            </Text>
          </Pressable>
        </View>

        {/* Each step is drawn fresh, so it plays from its start. */}
        {step === 0 ? (
          <View key={step} style={{ flex: 1 }}>
            {opening}
          </View>
        ) : (
        <View key={step} style={{ flex: 1 }}>
          <View style={s.head}>
            <Rise delay={0} still={still}>
              <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
                {words.eyebrow}
              </Text>
            </Rise>
            <Rise delay={60} still={still}>
              <Text variant="pageTitle" style={s.title} maxFontSizeMultiplier={1.15}>
                {words.title}
              </Text>
            </Rise>
            <Rise delay={160} still={still}>
              <Text color="inkSoft" style={s.body} maxFontSizeMultiplier={1.15}>
                {words.body}
              </Text>
            </Rise>
          </View>
          <View style={s.stage}>{stage}</View>
        </View>
        )}

        <View style={s.foot}>
          {/* Next is there from the start but wakes only when the step has played: a quick tap cannot skip it. */}
          <GlassButton primary label={last ? (hasPlace ? "Got it" : "Set up prayer times") : "Next"} disabled={!ready} onPress={next} />
          <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={step === 0} onPress={back} style={s.back}>
            <Text variant="label" color={step === 0 ? "paper" : "inkSoft"} style={{ textAlign: "center" }}>
              Back
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
