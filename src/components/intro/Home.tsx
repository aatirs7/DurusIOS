import { useLayoutEffect, useState, type ReactNode } from "react";
import { Image, useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Text } from "@/components/Text";
import { MARGIN, space } from "@/theme/layout";
import { WIDGET_ACCENTS, WIDGET_PAINTS, WIDGET_SKIES, withAlpha, type Hex } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { clock, MockLock, MockMedium, MockSky, MockSmall, mockDressed, mockMoment } from "@/widgets/Mock";
import { customSky } from "@/widgets/style";

import { FilmPage, Finger, Foot, Layer, MADE, NotNow, Rise, skyOf, useBeats, useCues, useFinger, useNow, useRun, WidgetsPill, type Palette } from "./core";

/*
  Take three, "On the Home Screen": a phone drawn on the page, and every
  idea acted out on it. The apps move down and the widget lands among
  them; the view moves in close to read it; a finger marks a prayer; the
  phone locks; and at the end the finger adds one, step by step, the way
  it is really done (hold, Edit, Add Widget, Durus).
*/

export const HOME_DWELL = [3600, 2800, 3800, 3000, 2600, 3600, 2200, 6000];

const PAGE = WIDGET_PAINTS.lavender;
const BLUE = WIDGET_ACCENTS.blue!.light;
const P: Palette = { ink: PAGE.ink, soft: PAGE.soft, faint: PAGE.low, accent: BLUE, button: PAGE.ink, buttonInk: PAGE.top, dark: false };
const BODY = WIDGET_PAINTS.charcoal.top;
const WALL = WIDGET_SKIES[1];
const WHITE = WIDGET_SKIES[0].ink;
/* The other apps: plain rounded squares in soft colours, no one's logo. */
const TINTS: Hex[] = [WIDGET_PAINTS.ocean.low, WIDGET_PAINTS.peach.low, WIDGET_PAINTS.mint.low, WIDGET_PAINTS.plum.low, WIDGET_PAINTS.sand.low, WIDGET_PAINTS.teal.low, WIDGET_PAINTS.wine.low, WIDGET_PAINTS.sky.low, WIDGET_PAINTS.olive.low, WIDGET_PAINTS.blush.low, WIDGET_PAINTS.slate.low, WIDGET_PAINTS.cocoa.low];
const ICON = require("../../../assets/brand/icon.png");
/* How far the view moves in to read the widget. */
const ZOOM = 1.55;

function PageBack({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="homePage" x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor={PAGE.top} />
          <Stop offset="1" stopColor={WIDGET_PAINTS.peach.top} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill="url(#homePage)" />
    </Svg>
  );
}

/* Where everything sits on the drawn screen. */
function geometry(sw: number, sh: number) {
  const pad = sw * 0.075;
  const cell = (sw - pad * 2) / 4;
  const icon = cell * 0.7;
  const rowH = cell * 1.16;
  const top = sh * 0.1;
  const dockH = cell * 1.12;
  const dockTop = sh - dockH - sh * 0.025;
  const wx = pad + (cell - icon) / 2;
  const ww = cell * 3 + icon;
  return { pad, cell, icon, rowH, top, dockH, dockTop, wx, ww, wh: ww * 0.47, s: sw / 300 };
}
type G = ReturnType<typeof geometry>;

/* The apps, four to a row, that move down `shift` rows when the widget comes. */
function Apps({ g, sw, shift }: { g: G; sw: number; shift: SharedValue<number> }) {
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: shift.value * g.rowH * 2 }] }));
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: sw, height: g.dockTop - 4, overflow: "hidden" }}>
      <Animated.View style={a}>
        {Array.from({ length: 16 }, (_, i) => {
          const r = Math.floor(i / 4);
          const c = i % 4;
          return (
            <View key={i} style={{ position: "absolute", left: g.pad + c * g.cell + (g.cell - g.icon) / 2, top: g.top + r * g.rowH, alignItems: "center", gap: g.icon * 0.1 }}>
              <View style={{ width: g.icon, height: g.icon, borderRadius: g.icon * 0.24, backgroundColor: TINTS[i % TINTS.length] }} />
              <View style={{ width: g.icon * 0.6, height: Math.max(2, g.icon * 0.08), borderRadius: 2, backgroundColor: withAlpha(WALL.ink, 0.22) }} />
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
}

function Dock({ g, sw }: { g: G; sw: number }) {
  return (
    <View style={{ position: "absolute", left: g.pad * 0.55, right: g.pad * 0.55, top: g.dockTop, height: g.dockH, borderRadius: g.dockH * 0.32, backgroundColor: withAlpha(WHITE, 0.34), flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingHorizontal: sw * 0.03 }}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ width: g.icon, height: g.icon, borderRadius: g.icon * 0.24, backgroundColor: TINTS[(i * 5 + 3) % TINTS.length] }} />
      ))}
    </View>
  );
}

/* The phone: its body, the screen with the dawn as wallpaper, the island, and what is on it. */
function Phone({ pw, ph, now, children, dark = false }: { pw: number; ph: number; now: number; children: ReactNode; dark?: boolean }) {
  const bezel = pw * 0.035;
  const r = pw * 0.16;
  const sw = pw - bezel * 2;
  const sh = ph - bezel * 2;
  return (
    <View style={{ width: pw, height: ph, borderRadius: r, backgroundColor: BODY, padding: bezel, shadowColor: BODY, shadowOpacity: 0.32, shadowRadius: 30, shadowOffset: { width: 0, height: 18 } }}>
      <View style={{ width: sw, height: sh, borderRadius: r - bezel, overflow: "hidden" }}>
        <Svg width={sw} height={sh} style={{ position: "absolute" }}>
          <Defs>
            <LinearGradient id="homeWall" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={WALL.top} />
              <Stop offset="1" stopColor={WALL.low} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={sw} height={sh} fill="url(#homeWall)" />
        </Svg>
        {children}
        {dark ? null : (
          <Text style={{ position: "absolute", left: sw * 0.1, top: sh * 0.022, color: WALL.ink, fontFamily: FONTS.uiMedium, fontSize: 11 * (sw / 300) + 2 }} allowFontScaling={false}>
            {clock(now).replace(/\s?[AP]M$/i, "")}
          </Text>
        )}
        <View style={{ position: "absolute", top: sh * 0.018, left: sw * 0.34, width: sw * 0.32, height: sh * 0.036, borderRadius: sh * 0.018, backgroundColor: BODY }} />
      </View>
    </View>
  );
}

/* A rounded outline that comes and goes around one part of the widget. */
function Ring({ at, i, box }: { at: SharedValue<number>; i: number; box: { x: number; y: number; w: number; h: number } }) {
  const a = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(at.value - i) * 1.6) }));
  return <Animated.View pointerEvents="none" style={[{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, borderRadius: 10, borderWidth: 2, borderColor: WHITE, backgroundColor: withAlpha(WHITE, 0.1) }, a]} />;
}

/* A line under the phone that changes with `at`, one of several. */
function Swap({ at, i, children }: { at: SharedValue<number>; i: number; children: ReactNode }) {
  const a = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(at.value - i) * 1.6) }));
  return <Animated.View style={[i === 0 ? null : { position: "absolute", left: 0, right: 0, top: 0 }, a]}>{children}</Animated.View>;
}

/* A step of adding one, brightest while it is the one being done. */
function Step({ at, i, n, floor, children }: { at: SharedValue<number>; i: number; n: number; /* Raised to 1 at the end, when all three are lit. */ floor: SharedValue<number>; children: string }) {
  const a = useAnimatedStyle(() => ({ opacity: Math.max(floor.value, 1 - Math.abs(at.value - i) * 0.62) }));
  return (
    <Animated.View style={[{ flexDirection: "row", alignItems: "center", gap: space(0.75) }, a]}>
      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: BLUE, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: PAGE.top, fontFamily: FONTS.uiMedium, fontSize: 12, textAlign: "center" }} maxFontSizeMultiplier={1.1}>
          {String(n)}
        </Text>
      </View>
      <Text style={{ color: PAGE.ink, fontSize: 14, lineHeight: 19 }} maxFontSizeMultiplier={1.1}>
        {children}
      </Text>
    </Animated.View>
  );
}

function Line({ children, n }: { children: string; n?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(1), paddingHorizontal: MARGIN }}>
      {n ? (
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: BLUE, alignItems: "center", justifyContent: "center" }}>
          <Text variant="label" style={{ color: PAGE.top, fontFamily: FONTS.uiMedium, textAlign: "center" }} maxFontSizeMultiplier={1.1}>
            {String(n)}
          </Text>
        </View>
      ) : null}
      <Text style={{ color: PAGE.ink, fontSize: 16, lineHeight: 22, textAlign: "center", flexShrink: 1 }} maxFontSizeMultiplier={1.15}>
        {children}
      </Text>
    </View>
  );
}

/* A shared value that is set by the beat's cues, eased to each new target. */
function useEase(start: number) {
  const still = useReducedMotion();
  const v = useSharedValue(start);
  const to = (x: number, dur = 600) => {
    v.value = still ? x : withTiming(x, { duration: dur, easing: Easing.inOut(Easing.cubic) });
  };
  return { v, to };
}

export function HomeFilm() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const b = useBeats(HOME_DWELL);
  const now = useNow();
  const finger = useFinger();
  const [marks, setMarks] = useState<number[]>([1, 0, 0, 0, 0]);
  const [mode, setMode] = useState<"home" | "edit" | "menu" | "sheet">("home");

  const room = height - insets.top - insets.bottom - 336;
  let ph = Math.min(room, 560);
  let pw = ph * 0.47;
  if (pw > width * 0.64) {
    pw = width * 0.64;
    ph = pw / 0.47;
  }
  const bezel = pw * 0.035;
  const sw = pw - bezel * 2;
  const sh = ph - bezel * 2;
  const g = geometry(sw, sh);
  const k = g.ww / 330;

  const m = mockMoment(now);
  /* The Home film shows the widget as it comes, in the sky of the hour, so the parts sit where the rings point. */
  const sky = skyOf(m);

  /* Apps moved down for the widget: 1 once it is there. */
  const shift = useEase(1);
  const widgetIn = useEase(1);
  const sheet = useEase(0);
  /* In close from reading the widget until the designs, so its words are big enough to read. */
  const zoom = useEase(0);
  const parts = useRun(2, 2400, 1100, b.step, "inOut", true);
  const sizes = useRun(1, 900, 900, b.step, "inOut", true);
  const made = useRun(MADE.length - 1, (MADE.length - 1) * 520, 400, b.step, "inOut", true);
  const lock = useRun(1, 700, 500, b.step, "inOut", true);
  const add = useEase(0);
  const lit = useEase(0.38);
  const rise = useRun(1, 1100, 1300, 0, "out");

  /* Each beat starts from its own picture, whatever the last one left (Back can come mid-beat). */
  useLayoutEffect(() => {
    const placed = b.step === 1 || b.step === 7 ? 0 : 1;
    shift.v.value = placed;
    widgetIn.v.value = placed;
    sheet.v.value = 0;
    add.v.value = 0;
    lit.v.value = 0.38;
    finger.reset();
    setMode("home");
    if (b.step < 3) setMarks([1, 0, 0, 0, 0]);
    zoom.to(b.step >= 2 && b.step <= 5 ? 1 : 0, 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b.step]);

  /* Dots of the wide widget, as MockMedium lays them out. */
  const dot = (i: number) => ({ x: g.wx + 15 * k + 8.5 * k + i * 26 * k, y: g.top + g.wh - 15 * k - 8.5 * k });
  const emptyY = g.top + 4.5 * g.rowH;

  useCues(b.step, {
    1: [
      [900, () => shift.to(1, 700)],
      [1300, () => widgetIn.to(1, 700)],
    ],
    3: [
      [0, () => setMarks([1, 0, 0, 0, 0])],
      [500, () => finger.go(dot(1).x, dot(1).y + 18)],
      [1050, () => finger.tap()],
      [1170, () => setMarks([1, 1, 0, 0, 0])],
      [1600, () => finger.go(dot(2).x, dot(2).y + 18, 360)],
      [2000, () => finger.tap()],
      [2120, () => setMarks([1, 1, 1, 0, 0])],
      [2600, () => finger.away()],
    ],
    7: [
      [400, () => finger.go(sw * 0.5, emptyY)],
      [1000, () => finger.tap(700)],
      [1800, () => setMode("edit")],
      [2000, () => { add.to(1, 400); finger.go(g.pad + 22 * g.s, sh * 0.045 + 11 * g.s, 480); }],
      [2550, () => finger.tap()],
      [2650, () => setMode("menu")],
      [2900, () => finger.go(g.pad + 40 * g.s, sh * 0.045 + 40 * g.s, 380)],
      [3350, () => finger.tap()],
      [3450, () => { setMode("sheet"); add.to(2, 400); sheet.to(1, 520); }],
      [4100, () => finger.go(sw * 0.5, sh * 0.28 + 64 * g.s, 420)],
      [4600, () => finger.tap()],
      [4750, () => { sheet.to(0, 420); setMode("home"); }],
      [4950, () => { shift.to(1, 600); widgetIn.to(1, 600); finger.away(); }],
      [5400, () => lit.to(1, 500)],
    ],
  });

  /* The zoom is about the widget's middle. */
  const zx = bezel + g.wx + g.ww / 2;
  const zy = bezel + g.top + g.wh / 2;
  /* One transform for the phone: its rise at the opening, and the move in close about the widget, brought to the middle. */
  const first = b.step === 0;
  const z = useAnimatedStyle(() => {
    const t = zoom.v.value;
    const up = first ? (1 - rise.value) * 120 : 0;
    return { opacity: first ? rise.value : 1, transform: [{ translateY: up + (ph / 2 - zy) * t }, { scale: 1 + (ZOOM - 1) * t }] };
  });
  const widgetStyle = useAnimatedStyle(() => ({ opacity: widgetIn.v.value, transform: [{ scale: 0.7 + 0.3 * widgetIn.v.value }] }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - sheet.v.value) * sh }] }));
  const lockStyle = useAnimatedStyle(() => ({ opacity: b.step === 6 ? lock.value : 0 }));

  const wideAt = (st?: (typeof MADE)[number]) => <MockMedium m={st ? mockDressed(m, st) : m} sky={st ? customSky(st) : sky} now={now} w={g.ww} marks={marks} style={st} />;

  const screen = (
    <>
      <Apps g={g} sw={sw} shift={shift.v} />
      <Dock g={g} sw={sw} />
      <Animated.View style={[{ position: "absolute", left: g.wx, top: g.top, width: g.ww, height: Math.max(g.wh, g.cell + g.icon) }, widgetStyle]}>
        {b.step === 4 ? (
          <View style={{ width: g.ww, height: g.cell + g.icon }}>
            <Layer j={0} at={sizes}>
              <View style={{ width: g.ww, height: g.cell + g.icon, alignItems: "center" }}>{wideAt()}</View>
            </Layer>
            <Layer j={1} at={sizes}>
              <View style={{ width: g.ww, flexDirection: "row", justifyContent: "space-between" }}>
                <MockSmall m={m} sky={sky} now={now} w={g.cell + g.icon} marks={marks} />
                <MockSky m={m} sky={sky} now={now} w={g.cell + g.icon} />
              </View>
            </Layer>
          </View>
        ) : b.step === 5 ? (
          <View>
            {MADE.map((st, j) => (
              <Layer key={j} j={j} at={made}>
                {wideAt(st)}
              </Layer>
            ))}
          </View>
        ) : (
          wideAt()
        )}
      </Animated.View>
      {b.step === 2 ? (
        <>
          <Ring at={parts} i={0} box={{ x: g.wx + 6 * k, y: g.top + g.wh * 0.38, w: g.ww * 0.42, h: g.wh * 0.4 }} />
          <Ring at={parts} i={1} box={{ x: g.wx + 6 * k, y: g.top + g.wh * 0.76, w: g.ww * 0.42, h: g.wh * 0.2 }} />
          <Ring at={parts} i={2} box={{ x: g.wx + g.ww * 0.52, y: g.top + g.wh * 0.08, w: g.ww * 0.45, h: g.wh * 0.84 }} />
        </>
      ) : null}
      {b.step === 7 ? (
        <>
          {/* Editing the Home Screen: Edit at the top, its menu, and the widget gallery. */}
          {mode !== "home" ? (
            <View style={{ position: "absolute", left: g.pad, top: sh * 0.045, gap: 6 * g.s }}>
              <View style={{ alignSelf: "flex-start", paddingHorizontal: 10 * g.s, height: 22 * g.s, borderRadius: 11 * g.s, justifyContent: "center", backgroundColor: withAlpha(WHITE, 0.6) }}>
                <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: 11 * g.s, color: WALL.ink }}>
                  Edit
                </Text>
              </View>
              {mode === "menu" || mode === "sheet" ? (
                <View style={{ paddingHorizontal: 12 * g.s, height: 26 * g.s, borderRadius: 9 * g.s, justifyContent: "center", backgroundColor: withAlpha(WHITE, 0.92) }}>
                  <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: 11 * g.s, color: WALL.ink }}>
                    Add Widget
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
          <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: sh * 0.24, height: sh * 0.76, borderTopLeftRadius: 22 * g.s, borderTopRightRadius: 22 * g.s, backgroundColor: WIDGET_PAINTS.cream.top, padding: 14 * g.s, gap: 12 * g.s }, sheetStyle]}>
            <View style={{ alignSelf: "center", width: 36 * g.s, height: 4 * g.s, borderRadius: 2 * g.s, backgroundColor: withAlpha(WALL.ink, 0.2) }} />
            <View style={{ height: 30 * g.s, borderRadius: 10 * g.s, backgroundColor: WIDGET_PAINTS.cream.low, justifyContent: "center", paddingHorizontal: 10 * g.s }}>
              <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiRegular, fontSize: 12 * g.s, color: WALL.ink }}>
                Durus
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 * g.s, padding: 8 * g.s, borderRadius: 12 * g.s, backgroundColor: withAlpha(BLUE, 0.1) }}>
              <Image source={ICON} style={{ width: 30 * g.s, height: 30 * g.s, borderRadius: 7 * g.s }} />
              <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: 13 * g.s, color: WALL.ink }}>
                Durus
              </Text>
            </View>
          </Animated.View>
        </>
      ) : null}
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: sw, height: sh }, lockStyle]}>
        {b.step === 6 ? <MockLock m={m} now={now} w={sw} h={sh} /> : null}
      </Animated.View>
      <Finger f={finger} color={WHITE} size={30 * g.s} />
    </>
  );

  const heads: { title: string; line: ReactNode }[] = [
    { title: "", line: null },
    { title: "Your Home Screen, with Durus on it.", line: <Line>The apps move over, and the next prayer moves in.</Line> },
    {
      title: "Read it in a glance.",
      line: (
        <View>
          <Swap at={parts} i={0}>
            <Line n={1}>The next prayer, counting down.</Line>
          </Swap>
          <Swap at={parts} i={1}>
            <Line n={2}>{"A dot for each of today's prayers."}</Line>
          </Swap>
          <Swap at={parts} i={2}>
            <Line n={3}>{"Today's five times."}</Line>
          </Swap>
        </View>
      ),
    },
    { title: "Prayed? Tap its dot.", line: <Line>It is marked, right from the widget.</Line> },
    { title: "Wide, small, or in Arabic.", line: <Line>{"The Prayer sky shows the next prayer's name in Arabic."}</Line> },
    {
      title: "Make it yours.",
      line: (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(1) }}>
          <Text style={{ color: PAGE.soft, fontSize: 15 }} maxFontSizeMultiplier={1.15}>
            Design yours on Barakah:
          </Text>
          <WidgetsPill ink={BLUE} fill={withAlpha(PAGE.top, 0.9)} />
        </View>
      ),
    },
    { title: "Even when it is locked.", line: <Line>The next prayer by the clock, as a card, or in a small circle.</Line> },
    {
      title: "Add yours.",
      /* All three stay on screen, the one being acted out brightest, so nothing is gone before it is read. */
      line: (
        <View style={{ gap: 4, alignSelf: "center" }}>
          <Step floor={lit.v} at={add.v} i={0} n={1}>
            Press and hold an empty spot.
          </Step>
          <Step floor={lit.v} at={add.v} i={1} n={2}>
            Tap Edit, then Add Widget.
          </Step>
          <Step floor={lit.v} at={add.v} i={2} n={3}>
            Search for Durus and pick a size.
          </Step>
        </View>
      ),
    },
  ];
  const h = heads[b.step];

  return (
    <FilmPage dark={false} background={<PageBack width={width} height={height} />}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space(1.5), paddingHorizontal: MARGIN, minHeight: 44 }}>
        <View style={{ flex: 1, flexDirection: "row", gap: 6, alignItems: "center" }} accessibilityLabel={`Step ${b.step + 1} of ${b.count}`}>
          {HOME_DWELL.map((_, i) => (
            <View key={i} style={{ width: i === b.step ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i <= b.step ? PAGE.ink : withAlpha(PAGE.ink, 0.18) }} />
          ))}
        </View>
        <NotNow p={P} onPress={b.close} />
      </View>

      <View key={b.step} style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: MARGIN, paddingTop: space(1), minHeight: 92, justifyContent: "center" }}>
          {b.step === 0 ? (
            <View style={{ alignItems: "center" }}>
              <Rise delay={200} from={8}>
                <Text style={{ color: PAGE.soft, fontSize: 18, textAlign: "center" }} maxFontSizeMultiplier={1.1}>
                  Introducing
                </Text>
              </Rise>
              <Rise delay={600} from={14} scale={0.9} dur={1100}>
                <Text accessibilityRole="header" style={{ color: PAGE.ink, fontFamily: FONTS.uiMedium, fontSize: 58, lineHeight: 66, letterSpacing: -1.5, textAlign: "center" }} maxFontSizeMultiplier={1}>
                  Widgets
                </Text>
              </Rise>
            </View>
          ) : (
            <Rise delay={0} from={14} dur={650}>
              <Text accessibilityRole="header" style={{ color: PAGE.ink, fontFamily: FONTS.uiMedium, fontSize: 28, lineHeight: 34, letterSpacing: -0.4, textAlign: "center" }} maxFontSizeMultiplier={1.1}>
                {h.title}
              </Text>
            </Rise>
          )}
        </View>

        {/* The phone, cut off below the screen's middle so the view can move in close. */}
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          <Animated.View style={[{ transformOrigin: [zx, zy, 0] }, z]}>
            <Phone pw={pw} ph={ph} now={now} dark={b.step === 6}>
              {screen}
            </Phone>
          </Animated.View>
        </View>

        <View style={{ height: 84, justifyContent: "center" }}>
          {b.step === 0 ? (
            <Rise delay={1900} from={8}>
              <Text style={{ color: BLUE, fontFamily: FONTS.uiMedium, fontSize: 20, textAlign: "center" }} maxFontSizeMultiplier={1.1}>
                for Durus.
              </Text>
            </Rise>
          ) : (
            <Rise delay={b.step === 2 || b.step === 7 ? 300 : 900} from={8}>
              {h.line}
            </Rise>
          )}
        </View>
      </View>

      <Foot p={P} b={b} dwell={HOME_DWELL} />
    </FilmPage>
  );
}
