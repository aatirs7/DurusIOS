import { router } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Modal, Pressable, useWindowDimensions, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";

import { Breath } from "@/components/Breath";
import { GlassButton } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { usePrayer } from "@/state/prayer";
import { MARGIN, space } from "@/theme/layout";
import { WIDGET_SKIES, withAlpha } from "@/theme/tokens";
import { makeStyles, useTheme } from "@/theme/useTheme";
import { LookPicker } from "@/widgets/LookPicker";
import { MockLock, MockMedium, MockSky, MockSmall, mockDressed, mockMoment, mockSky } from "@/widgets/Mock";
import { CUSTOM, customSky, designFor, type WidgetStyle } from "@/widgets/style";
import { liveAvailable } from "@/widgets/sync";

/*
  The widgets, introduced on a whole screen (owner, 19 Dec: "a full screen
  announcement ... animated, showing the types"). Four pages that move on by
  themselves until touched: the Home Screen widgets, their colours (the sky
  walking through the day, and the choice of a fixed look), the Lock Screen,
  and how to add one.

  PREVIEW ONLY for now: nothing opens this by itself. The owner opens it
  from Settings (the link is in GiftLinks, shown to the giver alone) and
  decides when everyone sees it.
*/

export const useWidgetsIntro = create<{ open: boolean; show: () => void; hide: () => void }>()((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

const PAGES = 5;
/* The page that shows the widget studio. */
const STUDIO = 2;

/* A few widgets made in the studio, shown one after another. */
const MADE: [string, WidgetStyle][] = [
  [CUSTOM, { paint: "forest", accent: "gold", motif: "crescent" }],
  [CUSTOM, { paint: "blush", accent: "rose", blend: "slant", motif: "stars" }],
  [CUSTOM, { paint: "midnight", accent: "blue", motif: "stars", arabic: true }],
  [CUSTOM, { paint: "sand", accent: "gold", blend: "solid", motif: "sun", hidePlace: true }],
  [CUSTOM, { paint: "plum", accent: "plain", blend: "slant", hideDots: true }],
];
const STAY_MS = 4200;
const EASE = Easing.inOut(Easing.cubic);

const useStyles = makeStyles((t) => ({
  page: { flex: 1, backgroundColor: t.colors.paper },
  head: { paddingHorizontal: MARGIN, alignItems: "center", gap: space(0.75), paddingTop: space(2) },
  title: { textAlign: "center", fontSize: 28, lineHeight: 34 },
  stage: { flex: 1, alignItems: "center", justifyContent: "center" },
  scene: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", gap: space(1.5) },
  caption: { paddingHorizontal: MARGIN, minHeight: 72, justifyContent: "center" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 8, paddingVertical: space(1.5) },
  foot: { paddingHorizontal: MARGIN, gap: space(0.5) },
  wait: { minHeight: 54, alignItems: "center", justifyContent: "center" },
  later: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  step: { flexDirection: "row", alignItems: "center", gap: space(1.5), alignSelf: "stretch" },
  /* Frosted: a pane of light over the page, with a bright edge. */
  steps: { gap: space(2), padding: space(2.5), borderRadius: 26, borderWidth: 1, borderColor: withAlpha(t.colors.paper, 0.9), backgroundColor: withAlpha(t.colors.paper, 0.55), shadowColor: t.colors.ink, shadowOpacity: 0.12, shadowRadius: 22, shadowOffset: { width: 0, height: 12 } },
  pill: { minHeight: 44, paddingHorizontal: space(3), borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(t.colors.paper, 0.55) },
  num: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapis },
}));

/* A page of the stage: in view when the stage is at its number, sliding and fading as the stage moves. */
function Scene({ i, at, on, children }: { i: number; at: SharedValue<number>; on: boolean; children: ReactNode }) {
  const s = useStyles();
  const style = useAnimatedStyle(() => {
    const d = at.value - i;
    return { opacity: Math.max(0, 1 - Math.abs(d)), transform: [{ translateX: -d * 44 }] };
  });
  return (
    <Animated.View style={[s.scene, style]} pointerEvents={on ? "auto" : "none"} accessibilityElementsHidden={!on} importantForAccessibility={on ? "auto" : "no-hide-descendants"}>
      {children}
    </Animated.View>
  );
}

/* Something on a page arriving in its turn: up a little, and into focus. */
function Rise({ on, delay, still, children }: { on: boolean; delay: number; still: boolean; children: ReactNode }) {
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) {
      v.value = 1;
      return;
    }
    v.value = on ? withDelay(delay, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) })) : withTiming(0, { duration: 200 });
  }, [on, delay, still, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 18 }, { scale: 0.95 + 0.05 * v.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/*
  One sky of the walk through the day. The skies are stacked in order, with
  the first again on top of the last, so each fades in over the one before
  and the walk comes round without a seam.
*/
function SkyLayer({ j, hour, children }: { j: number; hour: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const base = Math.floor(hour.value);
    return { opacity: j === base ? 1 : j === base + 1 ? hour.value - base : 0 };
  });
  return <Animated.View style={[j === 0 ? null : { position: "absolute", left: 0, top: 0 }, style]}>{children}</Animated.View>;
}

function Step({ n, children }: { n: number; children: string }) {
  const s = useStyles();
  return (
    <View style={s.step}>
      <View style={s.num}>
        <Text color="paper" maxFontSizeMultiplier={1.1} style={{ textAlign: "center" }}>
          {String(n)}
        </Text>
      </View>
      <Text style={{ flex: 1, fontSize: 17, lineHeight: 24 }}>{children}</Text>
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
  const pick = usePrayer((st) => st.widgetLook ?? null);
  const hasPlace = usePrayer((st) => !!st.place);

  const [page, setPage] = useState(0);
  /* The furthest page reached. The button comes only once every page has been seen (owner, 19 Dec: "I'm very drawn to click it immediately and then I just skip the whole thing"). */
  const [seen, setSeen] = useState(0);
  useEffect(() => setSeen((x) => Math.max(x, page)), [page]);
  /* Moves on by itself until the first touch. */
  const [auto, setAuto] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [marks, setMarks] = useState<number[]>([0, 0, 0, 0, 0]);

  const at = useSharedValue(0);
  const hour = useSharedValue(0);
  const made = useSharedValue(0);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    at.value = still ? page : withTiming(page, { duration: 560, easing: EASE });
  }, [page, still, at]);

  useEffect(() => {
    if (!auto || still || page >= PAGES - 1) return;
    const id = setTimeout(() => setPage((p) => Math.min(PAGES - 1, p + 1)), STAY_MS);
    return () => clearTimeout(id);
  }, [auto, still, page]);

  /* On the first page the dots are marked one after another, as a tap on the widget does. */
  useEffect(() => {
    if (page !== 0) return;
    setMarks([0, 0, 0, 0, 0]);
    const a = setTimeout(() => setMarks([1, 0, 0, 0, 0]), 1500);
    const b = setTimeout(() => setMarks([1, 1, 0, 0, 0]), 2300);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [page]);

  /* On the colours page the sky walks through the day, unless a fixed look is chosen. */
  const walking = page === 1 && !pick && !still;
  useEffect(() => {
    if (!walking) {
      cancelAnimation(hour);
      hour.value = 0;
      return;
    }
    hour.value = 0;
    hour.value = withRepeat(withTiming(6, { duration: 13000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(hour);
  }, [walking, hour]);

  /* On the studio page, widgets made there follow one another. */
  const making = page === STUDIO && !still;
  useEffect(() => {
    cancelAnimation(made);
    made.value = 0;
    if (!making) return;
    made.value = withRepeat(withTiming(MADE.length, { duration: MADE.length * 2200, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(made);
  }, [making, made]);

  const m = mockMoment(now);
  /* Each picture wears the design its kind of widget has now. */
  const sharedStyle = usePrayer((st) => st.widgetStyle ?? null);
  const designs = usePrayer((st) => st.widgetDesigns ?? null);
  const wide = designFor("wide", designs, pick, sharedStyle);
  const tiny = designFor("small", designs, pick, sharedStyle);
  const arch = designFor("sky", designs, pick, sharedStyle);
  const sky = mockSky(m, wide.look, wide.style);
  const stageH = Math.max(220, height - insets.top - insets.bottom - 400);
  const w = Math.min(width - MARGIN * 2, 340, stageH * 1.02);
  const small = (w - 12) / 2;

  const go = (p: number) => {
    haptics.select();
    setAuto(false);
    setPage(Math.max(0, Math.min(PAGES - 1, p)));
  };

  const live = liveAvailable();
  const WORDS: { eyebrow: string; title: string; body: string }[] = [
    { eyebrow: "New in Durus", title: "Prayer times on your Home Screen", body: "The next prayer, a live countdown and the day's times. Tap a dot to mark a prayer without opening the app." },
    { eyebrow: "Colors", title: "It wears the sky of the hour", body: "Dawn, midday, golden hour, sunset, night. Or choose one look and keep it." },
    { eyebrow: "Widget studio", title: "Or build your own", body: "Each widget can have its own colors, a background effect, a crescent or stars, and what it shows. It lives on Barakah: tap Widgets." },
    { eyebrow: "Lock Screen", title: "There before you unlock", body: live ? "By the date, as a card, or a small circle. A live countdown can be switched on in Settings." : "By the date, as a card, or a small circle." },
    { eyebrow: "Add one", title: "It takes ten seconds", body: hasPlace ? "Your city is set, so the times are ready." : "Set your city first, so the times are yours." },
  ];
  const words = WORDS[page];
  const last = page === PAGES - 1;

  const finish = () => {
    hide();
    if (!hasPlace) router.push("/barakah?setup=prayer" as never);
  };

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={hide} statusBarTranslucent>
      <View style={[s.page, { paddingTop: insets.top, paddingBottom: insets.bottom + space(2) }]} accessibilityViewIsModal>
        <Breath calm frost />
        <View style={s.head}>
          <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
            {words.eyebrow}
          </Text>
          <Text variant="pageTitle" style={s.title} maxFontSizeMultiplier={1.15}>
            {words.title}
          </Text>
        </View>

        <Pressable style={s.stage} accessibilityLabel="Next" accessibilityRole="button" onPress={() => go(last ? 0 : page + 1)}>
          <Scene i={0} at={at} on={page === 0}>
            <Rise on={page === 0} delay={80} still={still}>
              <MockMedium m={mockDressed(m, wide.style)} sky={sky} now={now} w={w} marks={marks} style={wide.style} />
            </Rise>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Rise on={page === 0} delay={260} still={still}>
                <MockSmall m={mockDressed(m, tiny.style)} sky={mockSky(m, tiny.look, tiny.style)} now={now} w={small} marks={marks} style={tiny.style} />
              </Rise>
              <Rise on={page === 0} delay={420} still={still}>
                <MockSky m={m} sky={mockSky(m, arch.look, arch.style)} now={now} w={small} style={arch.style} />
              </Rise>
            </View>
          </Scene>

          <Scene i={1} at={at} on={page === 1}>
            <Rise on={page === 1} delay={80} still={still}>
              {pick ? (
                <MockMedium m={m} sky={sky} now={now} w={w} marks={[1, 1, 0, 0, 0]} />
              ) : (
                <View>
                  {[0, 1, 2, 3, 4, 5, 0].map((k, j) => (
                    <SkyLayer key={j} j={j} hour={hour}>
                      <MockMedium m={m} sky={WIDGET_SKIES[k]} now={now} w={w} marks={[1, 1, 0, 0, 0]} />
                    </SkyLayer>
                  ))}
                </View>
              )}
            </Rise>
            <Rise on={page === 1} delay={300} still={still}>
              <View style={{ width: w }}>
                <LookPicker
                  size={Math.min(36, (w - 8 * 5) / 6 - 10)}
                  onPick={() => {
                    setAuto(false);
                    /* A look picked here is for every widget. */
                    usePrayer.getState().setWidgetDesigns(null);
                  }}
                />
              </View>
            </Rise>
          </Scene>

          <Scene i={STUDIO} at={at} on={page === STUDIO}>
            <Rise on={page === STUDIO} delay={80} still={still}>
              <View>
                {[...MADE, MADE[0]].map(([look, style], j) => (
                  <SkyLayer key={j} j={j} hour={made}>
                    <MockMedium m={mockDressed(m, style)} sky={look === CUSTOM ? customSky(style) : sky} now={now} w={w} marks={[1, 1, 0, 0, 0]} style={style} />
                  </SkyLayer>
                ))}
              </View>
            </Rise>
            <Rise on={page === STUDIO} delay={300} still={still}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open the widget studio"
                hitSlop={8}
                onPress={() => {
                  haptics.select();
                  hide();
                  router.push("/widgets" as never);
                }}
                style={[s.pill, { borderColor: theme.colors.lapis }]}
              >
                <Text color="lapis" style={{ textAlign: "center" }}>
                  Open the widget studio
                </Text>
              </Pressable>
            </Rise>
          </Scene>

          <Scene i={3} at={at} on={page === 3}>
            <Rise on={page === 3} delay={80} still={still}>
              <MockLock m={m} now={now} w={w} h={Math.min(stageH - 8, w * 0.86)} />
            </Rise>
          </Scene>

          <Scene i={4} at={at} on={page === 4}>
            <View style={[s.steps, { width: w }]}>
              <Rise on={page === 4} delay={80} still={still}>
                <Step n={1}>Press and hold an empty spot on your Home Screen.</Step>
              </Rise>
              <Rise on={page === 4} delay={220} still={still}>
                <Step n={2}>Tap Edit at the top, then Add Widget.</Step>
              </Rise>
              <Rise on={page === 4} delay={360} still={still}>
                <Step n={3}>Search for Durus and pick a size.</Step>
              </Rise>
              <Rise on={page === 4} delay={500} still={still}>
                <Text color="inkSoft" style={{ textAlign: "center" }}>
                  For the Lock Screen: press and hold it, then tap Customize. To change how they look: Barakah, then Widgets.
                </Text>
              </Rise>
            </View>
          </Scene>
        </Pressable>

        <View style={s.caption}>
          <Text style={{ textAlign: "center", fontSize: 17, lineHeight: 24 }} maxFontSizeMultiplier={1.15}>
            {words.body}
          </Text>
        </View>

        <View style={s.dots} accessibilityLabel={`Page ${page + 1} of ${PAGES}`}>
          {Array.from({ length: PAGES }, (_, i) => (
            <Pressable key={i} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Go to page ${i + 1}`} onPress={() => go(i)}>
              <View style={{ width: i === page ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: i === page ? theme.colors.lapis : theme.colors.rule }} />
            </Pressable>
          ))}
        </View>

        <View style={s.foot}>
          {seen >= PAGES - 1 ? (
            <GlassButton primary label={last ? (hasPlace ? "Got it" : "Set up prayer times") : "How to add one"} onPress={() => (last ? finish() : go(PAGES - 1))} />
          ) : (
            /* Holds the button's place so nothing moves when it arrives. */
            <View style={s.wait}>
              <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                Tap the picture to go on
              </Text>
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Not now"
            onPress={() => {
              haptics.select();
              hide();
            }}
            style={s.later}
          >
            <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
              {last ? "Close" : "Not now"}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
