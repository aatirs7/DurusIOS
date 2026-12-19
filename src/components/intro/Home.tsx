import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { Image, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Text } from "@/components/Text";
import { MARGIN, space } from "@/theme/layout";
import { WIDGET_ACCENTS, WIDGET_LOOKS, WIDGET_PAINTS, WIDGET_SKIES, withAlpha, type Hex } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { clock, LookSwatch, MockLock, MockMedium, MockSky, MockSmall, mockDressed, mockMoment } from "@/widgets/Mock";
import { customSky, type WidgetStyle } from "@/widgets/style";

import { FilmPage, Finger, Foot, Layer, NotNow, Rise, skyOf, useBeats, useCues, useFinger, useNow, useRun, type Palette } from "./core";

/* Reduce Motion settings, read with a fallback (the test mock of Reanimated lacks the enum). */
const NEVER = (ReduceMotion?.Never ?? "never") as ReduceMotion;

/*
  The widgets announcement (owner, 19 Dec: of three takes, "the third one
  is the best ... let's make that one even better"). A phone drawn on the
  page, and every idea acted out on it: the apps move down and the widget
  lands among them; the view moves in close to read it; a finger marks a
  prayer; many designs fade one into the next; the finger opens Durus,
  goes to Barakah, taps Widgets and repaints it in the widget studio; the
  phone locks; and at the end the finger adds one, the way it is really
  done (hold, Edit, Add Widget, Durus).
*/

export const HOME_DWELL = [3600, 2800, 3800, 3400, 2600, 5000, 6800, 2600, 6000];

const PAGE = WIDGET_PAINTS.lavender;
const BLUE = WIDGET_ACCENTS.blue!.light;
const P: Palette = { ink: PAGE.ink, soft: PAGE.soft, faint: PAGE.low, accent: BLUE, button: PAGE.ink, buttonInk: PAGE.top, dark: false };
const BODY = WIDGET_PAINTS.charcoal.top;
/* The phone's wallpaper: deep blue to plum, none of the widget's own skies, so a widget never sinks into it. */
const WALL = { top: WIDGET_PAINTS.ocean.top, low: WIDGET_PAINTS.plum.low };
/* Dark words on the white chips and the gallery. */
const CHIP_INK = WIDGET_PAINTS.cream.ink;
const WHITE = WIDGET_SKIES[0].ink;
/* Durus itself, drawn in its light look. */
const APP = WIDGET_LOOKS.paper;
/* The other apps: plain rounded squares in soft colours, no one's logo. */
const TINTS: Hex[] = [WIDGET_PAINTS.ocean.low, WIDGET_PAINTS.peach.low, WIDGET_PAINTS.mint.low, WIDGET_PAINTS.plum.low, WIDGET_PAINTS.sand.low, WIDGET_PAINTS.teal.low, WIDGET_PAINTS.wine.low, WIDGET_PAINTS.sky.low, WIDGET_PAINTS.olive.low, WIDGET_PAINTS.blush.low, WIDGET_PAINTS.slate.low, WIDGET_PAINTS.cocoa.low];
const ICON = require("../../../assets/brand/icon.png");
/* How far the view moves in to read the widget. */
const ZOOM = 1.55;

/* Designs made in the studio, shown one fading into the next. */
export const DESIGNS: WidgetStyle[] = [
  { paint: "forest", accent: "gold", motif: "crescent" },
  { paint: "blush", accent: "rose", blend: "slant", motif: "stars" },
  { paint: "midnight", accent: "blue", motif: "night", arabic: true },
  { paint: "sand", accent: "gold", blend: "solid", motif: "sun", hideList: true, big: true },
  { paint: "teal", accent: "green", blend: "slant", motif: "star" },
  { paint: "lavender", accent: "blue", motif: "hour" },
  { paint: "wine", accent: "gold", motif: "crescent", font: "serif" },
  { paint: "ocean", accent: "blue", blend: "slant", motif: "stars", strong: true },
  { paint: "peach", accent: "rose", blend: "solid", motif: "sun", hideList: true },
  { paint: "charcoal", accent: "gold", motif: "hour", arabic: true },
];
/* In the studio, the finger picks these two swatches in turn. */
const PICKS = [1, 4];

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

/* Where everything sits on the drawn screen. `u` is one point of a real 390 wide phone. */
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
  const u = sw / 390;
  return { pad, cell, icon, rowH, top, dockH, dockTop, wx, ww, wh: ww * 0.47, s: sw / 300, u };
}
type G = ReturnType<typeof geometry>;

/* Where the app's own parts sit, for the finger to find them. */
function appPlaces(g: G, sw: number, sh: number) {
  const u = g.u;
  const dockL = g.pad * 0.55 + sw * 0.03;
  const dockW = sw - g.pad * 1.1 - sw * 0.06;
  const tabTop = sh - 24 * u - 62 * u;
  const pillY = sh * 0.08 + 48 * u;
  const pills = [
    { x: 22 * u, w: 98 * u, label: "This month" },
    { x: 128 * u, w: 90 * u, label: "Practices" },
    { x: 226 * u, w: 92 * u, label: "Widgets" },
  ];
  const pvW = sw * 0.88;
  const pvY = sh * 0.08 + 96 * u;
  const swS = 40 * u;
  const swGap = 14 * u;
  const swY = pvY + pvW * 0.47 + 46 * u;
  const swX = (i: number) => sw / 2 - (6 * swS + 5 * swGap) / 2 + swS / 2 + i * (swS + swGap);
  return {
    durus: { x: dockL + dockW / 8, y: g.dockTop + g.dockH / 2 },
    tabTop,
    barakah: { x: 16 * u + (sw - 32 * u) * 0.9, y: tabTop + 31 * u },
    pillY,
    pills,
    widgets: { x: pills[2].x + pills[2].w / 2, y: pillY + 15 * u },
    pvW,
    pvY,
    swS,
    swY,
    swX,
  };
}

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
              <View style={{ width: g.icon * 0.6, height: Math.max(2, g.icon * 0.08), borderRadius: 2, backgroundColor: withAlpha(WHITE, 0.35) }} />
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
}

/* The dock, Durus first in it. */
function Dock({ g, sw }: { g: G; sw: number }) {
  return (
    <View style={{ position: "absolute", left: g.pad * 0.55, right: g.pad * 0.55, top: g.dockTop, height: g.dockH, borderRadius: g.dockH * 0.32, backgroundColor: withAlpha(WHITE, 0.34), flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingHorizontal: sw * 0.03 }}>
      <Image source={ICON} accessibilityIgnoresInvertColors style={{ width: g.icon, height: g.icon, borderRadius: g.icon * 0.24 }} />
      {[1, 2, 3].map((i) => (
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
          <Text style={{ position: "absolute", left: sw * 0.1, top: sh * 0.022, color: WHITE, fontFamily: FONTS.uiMedium, fontSize: 11 * (sw / 300) + 2 }} allowFontScaling={false}>
            {clock(now).replace(/\s?[AP]M$/i, "")}
          </Text>
        )}
        <View style={{ position: "absolute", top: sh * 0.018, left: sw * 0.34, width: sw * 0.32, height: sh * 0.036, borderRadius: sh * 0.018, backgroundColor: BODY }} />
      </View>
    </View>
  );
}

/* Small words drawn on the phone's screen, sized to it. */
function Tiny({ children, size, color, bold = false }: { children: string; size: number; color: string; bold?: boolean }) {
  return (
    <Text allowFontScaling={false} numberOfLines={1} style={{ fontSize: size, lineHeight: size * 1.25, color, fontFamily: bold ? FONTS.uiMedium : FONTS.uiRegular, textAlign: "center" }}>
      {children}
    </Text>
  );
}

/*
  Durus, drawn on the phone: it opens on Search, the finger goes to
  Barakah, then to its Widgets pill, and the widget studio slides in.
*/
function AppScreens({ g, sw, sh, m, now, open, page, studio, paint, picked }: { g: G; sw: number; sh: number; m: ReturnType<typeof mockMoment>; now: number; open: SharedValue<number>; page: SharedValue<number>; studio: SharedValue<number>; paint: SharedValue<number>; picked: number }) {
  const u = g.u;
  const at = appPlaces(g, sw, sh);
  const shown = useAnimatedStyle(() => ({ opacity: open.value }));
  const search = useAnimatedStyle(() => ({ opacity: 1 - page.value }));
  const barakah = useAnimatedStyle(() => ({ opacity: page.value }));
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - studio.value) * sw }] }));
  const faint = withAlpha(APP.ink, 0.07);
  const tabs = ["Search", "Read", "Progress", "Learn", "Barakah"];
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: sw, height: sh, backgroundColor: APP.top }, shown]}>
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: sw, height: sh, alignItems: "center", justifyContent: "center" }, search]}>
        <View style={{ width: sw * 0.8, height: 44 * u, borderRadius: 22 * u, backgroundColor: faint, justifyContent: "center", paddingHorizontal: 16 * u, alignItems: "flex-start" }}>
          <Tiny size={15 * u} color={APP.soft}>
            Search
          </Tiny>
        </View>
      </Animated.View>
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: sw, height: sh }, barakah]}>
        <View style={{ position: "absolute", left: 22 * u, top: sh * 0.08 }}>
          <Text allowFontScaling={false} style={{ fontSize: 30 * u, lineHeight: 36 * u, color: APP.ink, fontFamily: FONTS.uiMedium }}>
            Barakah
          </Text>
        </View>
        {at.pills.map((p) => (
          <View key={p.label} style={{ position: "absolute", left: p.x, top: at.pillY, width: p.w, height: 30 * u, borderRadius: 15 * u, borderWidth: 1, borderColor: withAlpha(APP.glow, p.label === "Widgets" ? 0.6 : 0.25), backgroundColor: p.label === "Widgets" ? withAlpha(APP.glow, 0.1) : "transparent", alignItems: "center", justifyContent: "center" }}>
            <Tiny size={13 * u} color={APP.glow} bold={p.label === "Widgets"}>
              {p.label}
            </Tiny>
          </View>
        ))}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={{ position: "absolute", left: (i % 2 === 0 ? 22 : 201) * u, top: at.pillY + 48 * u + Math.floor(i / 2) * 118 * u, width: 167 * u, height: 106 * u, borderRadius: 18 * u, backgroundColor: faint }} />
        ))}
      </Animated.View>
      {/* The tab bar, Barakah lit once it is the page. */}
      <View style={{ position: "absolute", left: 16 * u, right: 16 * u, top: at.tabTop, height: 62 * u, borderRadius: 31 * u, backgroundColor: withAlpha(APP.low, 0.96), flexDirection: "row", alignItems: "center" }}>
        {tabs.map((t, i) => (
          <View key={t} style={{ flex: 1, alignItems: "center", gap: 3 * u }}>
            <View style={{ width: 18 * u, height: 18 * u, borderRadius: 9 * u, backgroundColor: withAlpha(i === 4 ? APP.glow : APP.soft, i === 4 ? 0.8 : 0.35) }} />
            <Tiny size={10 * u} color={i === 4 ? APP.glow : APP.soft}>
              {t}
            </Tiny>
          </View>
        ))}
      </View>
      {/* The widget studio, sliding in over Barakah. */}
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: sw, height: sh, backgroundColor: APP.top }, slide]}>
        <View style={{ position: "absolute", left: 0, right: 0, top: sh * 0.075, alignItems: "center" }}>
          <Text allowFontScaling={false} style={{ fontSize: 20 * u, lineHeight: 26 * u, color: APP.ink, fontFamily: FONTS.uiMedium }}>
            Widget studio
          </Text>
          <View style={{ flexDirection: "row", marginTop: 12 * u, borderRadius: 16 * u, backgroundColor: withAlpha(APP.ink, 0.06), padding: 3 * u }}>
            {["Wide", "Small", "Sky", "Lock Screen"].map((k, i) => (
              <View key={k} style={{ paddingHorizontal: 12 * u, height: 28 * u, borderRadius: 14 * u, justifyContent: "center", backgroundColor: i === 0 ? APP.glow : "transparent" }}>
                <Tiny size={12 * u} color={i === 0 ? APP.top : APP.ink}>
                  {k}
                </Tiny>
              </View>
            ))}
          </View>
        </View>
        <View style={{ position: "absolute", left: (sw - at.pvW) / 2, top: at.pvY }}>
          {[null, DESIGNS[PICKS[0]], DESIGNS[PICKS[1]]].map((st, j) => (
            <Layer key={j} j={j} at={paint}>
              <MockMedium m={st ? mockDressed(m, st) : m} sky={st ? customSky(st) : skyOf(m)} now={now} w={at.pvW} marks={[1, 0, 0, 0, 0]} style={st} />
            </Layer>
          ))}
        </View>
        <View style={{ position: "absolute", left: 0, right: 0, top: at.swY - 26 * u, alignItems: "center" }}>
          <Tiny size={13 * u} color={APP.ink} bold>
            Colors
          </Tiny>
        </View>
        {DESIGNS.slice(0, 6).map((st, i) => (
          <View key={i} style={{ position: "absolute", left: at.swX(i) - at.swS / 2 - 3 * u, top: at.swY - 3 * u, padding: 2 * u, borderRadius: at.swS, borderWidth: 1.5 * u, borderColor: picked === i ? APP.ink : "transparent" }}>
            <LookSwatch sky={customSky(st)} size={at.swS - 2 * u} />
          </View>
        ))}
      </Animated.View>
    </Animated.View>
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

/*
  A design, held a while and then fading slowly into the next (owner,
  19 Dec: the designs flashed by too fast). `at` runs on through the
  list; each picture holds for the first half of its turn and fades in
  the second.
*/
function Slow({ j, at, children }: { j: number; at: SharedValue<number>; children: ReactNode }) {
  const a = useAnimatedStyle(() => {
    const base = Math.floor(at.value);
    const f = at.value - base;
    const t = Math.max(0, Math.min(1, (f - 0.45) / 0.55));
    const e = t * t * (3 - 2 * t);
    return { opacity: j === base ? 1 : j === base + 1 ? e : 0 };
  });
  return <Animated.View style={[j === 0 ? null : { position: "absolute", left: 0, top: 0 }, a]}>{children}</Animated.View>;
}

/* A step, brightest while it is the one being done. */
function Step({ at, i, n, floor, children }: { at: SharedValue<number>; i: number; n: number; /* Raised to 1 at the end, when all are lit. */ floor: SharedValue<number>; children: string }) {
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
  const [picked, setPicked] = useState(-1);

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
  const at = appPlaces(g, sw, sh);
  const k = g.ww / 330;

  const m = mockMoment(now);
  /* The film shows the widget as it comes, in the sky of the hour, so the parts sit where the rings point. */
  const sky = skyOf(m);

  /* Apps moved down for the widget: 1 once it is there. */
  const shift = useEase(1);
  const widgetIn = useEase(1);
  const sheet = useEase(0);
  /* In close from reading the widget until the designs, so its words are big enough to read. */
  const zoom = useEase(0);
  const parts = useRun(2, 2400, 1100, b.step, "inOut", true);
  const sizes = useRun(1, 900, 900, b.step, "inOut", true);
  const lock = useRun(1, 700, 500, b.step, "inOut", true);
  const add = useEase(0);
  const lit = useEase(0.38);
  const app = useEase(0);
  const page = useEase(0);
  const studio = useEase(0);
  const paint = useEase(0);
  const rise = useRun(1, 1100, 1300, 0, "out");
  /* The designs, round and round while their beat is up. */
  const loop = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(loop);
    loop.value = 0;
    if (b.step !== 5) return;
    /* Only fades, so it plays with Reduce Motion on too. */
    loop.value = withRepeat(withTiming(DESIGNS.length, { duration: DESIGNS.length * 2000, easing: Easing.linear, reduceMotion: NEVER }), -1, false, undefined, NEVER);
    return () => cancelAnimation(loop);
  }, [b.step, loop]);

  /* Each beat starts from its own picture, whatever the last one left (Back can come mid-beat). */
  useLayoutEffect(() => {
    const placed = b.step === 1 || b.step === 8 ? 0 : 1;
    shift.v.value = placed;
    widgetIn.v.value = placed;
    sheet.v.value = 0;
    add.v.value = 0;
    lit.v.value = 0.38;
    app.v.value = 0;
    page.v.value = 0;
    studio.v.value = 0;
    paint.v.value = 0;
    finger.reset();
    setMode("home");
    setPicked(-1);
    if (b.step < 3) setMarks([1, 0, 0, 0, 0]);
    zoom.to(b.step >= 2 && b.step <= 5 ? 1 : 0, 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b.step]);

  /* Dots of the wide widget, as MockMedium lays them out: 28 wide cells, in from the padding, near the bottom. */
  const dot = (i: number) => ({ x: g.wx + 16 * k + 14 * k + i * 28 * k, y: g.top + g.wh - 16 * k - 12 * k });
  const emptyY = g.top + 4.5 * g.rowH;
  /* The finger marks the prayer whose time has begun (Fajr before dawn), those before it already marked. */
  const tapAt = Math.max(0, m.current);
  const before = (t: number) => [0, 1, 2, 3, 4].map((i) => (i < t ? 1 : 0));

  useCues(b.step, {
    1: [
      [900, () => shift.to(1, 700)],
      [1300, () => widgetIn.to(1, 700)],
    ],
    3: [
      [0, () => setMarks(before(tapAt))],
      [500, () => finger.go(dot(tapAt).x, dot(tapAt).y + 3)],
      [1050, () => finger.tap()],
      [1170, () => setMarks(before(tapAt).map((v, i) => (i === tapAt ? 0.5 : v)))],
      [1350, () => add.to(1, 400)],
      [2000, () => finger.tap()],
      [2120, () => setMarks(before(tapAt).map((v, i) => (i === tapAt ? 1 : v)))],
      [2700, () => { finger.away(); lit.to(1, 400); }],
    ],
    6: [
      [1000, () => finger.go(at.durus.x, at.durus.y)],
      [1500, () => finger.tap()],
      [1650, () => app.to(1, 450)],
      [2250, () => finger.go(at.barakah.x, at.barakah.y, 480)],
      [2750, () => finger.tap()],
      [2850, () => { page.to(1, 450); zoom.to(0.55, 700); }],
      [3350, () => { add.to(1, 400); finger.go(at.widgets.x, at.widgets.y, 480); }],
      [3850, () => finger.tap()],
      [3950, () => studio.to(1, 520)],
      [4600, () => { add.to(2, 400); finger.go(at.swX(PICKS[0]), at.swY + at.swS / 2, 480); }],
      [5050, () => finger.tap()],
      [5150, () => { setPicked(PICKS[0]); paint.to(1, 800); }],
      [5600, () => finger.go(at.swX(PICKS[1]), at.swY + at.swS / 2, 420)],
      [6000, () => finger.tap()],
      [6100, () => { setPicked(PICKS[1]); paint.to(2, 800); }],
      [6500, () => { finger.away(); lit.to(1, 400); }],
    ],
    8: [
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
  const lockStyle = useAnimatedStyle(() => ({ opacity: b.step === 7 ? lock.value : 0 }));

  const wideAt = (st?: WidgetStyle) => <MockMedium m={st ? mockDressed(m, st) : m} sky={st ? customSky(st) : sky} now={now} w={g.ww} marks={marks} style={st} />;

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
                <MockSmall m={m} sky={sky} now={now} w={g.cell + g.icon} />
                <MockSky m={m} sky={sky} now={now} w={g.cell + g.icon} />
              </View>
            </Layer>
          </View>
        ) : b.step === 5 ? (
          <View>
            {[...DESIGNS, DESIGNS[0]].map((st, j) => (
              <Slow key={j} j={j} at={loop}>
                {wideAt(st)}
              </Slow>
            ))}
          </View>
        ) : (
          wideAt()
        )}
      </Animated.View>
      {b.step === 2 ? (
        <>
          <Ring at={parts} i={0} box={{ x: g.wx + 6 * k, y: g.top + g.wh * 0.3, w: g.ww * 0.46, h: g.wh * 0.42 }} />
          <Ring at={parts} i={1} box={{ x: g.wx + 6 * k, y: g.top + g.wh * 0.72, w: g.ww * 0.46, h: g.wh * 0.22 }} />
          <Ring at={parts} i={2} box={{ x: g.wx + g.ww * 0.55, y: g.top + g.wh * 0.1, w: g.ww * 0.42, h: g.wh * 0.8 }} />
        </>
      ) : null}
      {b.step === 6 ? <AppScreens g={g} sw={sw} sh={sh} m={m} now={now} open={app.v} page={page.v} studio={studio.v} paint={paint.v} picked={picked} /> : null}
      {b.step === 8 ? (
        <>
          {/* Editing the Home Screen: Edit at the top, its menu, and the widget gallery. */}
          {mode !== "home" ? (
            <View style={{ position: "absolute", left: g.pad, top: sh * 0.045, gap: 6 * g.s }}>
              <View style={{ alignSelf: "flex-start", paddingHorizontal: 10 * g.s, height: 22 * g.s, borderRadius: 11 * g.s, justifyContent: "center", backgroundColor: withAlpha(WHITE, 0.6) }}>
                <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: 11 * g.s, color: CHIP_INK }}>
                  Edit
                </Text>
              </View>
              {mode === "menu" || mode === "sheet" ? (
                <View style={{ paddingHorizontal: 12 * g.s, height: 26 * g.s, borderRadius: 9 * g.s, justifyContent: "center", backgroundColor: withAlpha(WHITE, 0.92) }}>
                  <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: 11 * g.s, color: CHIP_INK }}>
                    Add Widget
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
          <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: sh * 0.24, height: sh * 0.76, borderTopLeftRadius: 22 * g.s, borderTopRightRadius: 22 * g.s, backgroundColor: WIDGET_PAINTS.cream.top, padding: 14 * g.s, gap: 12 * g.s }, sheetStyle]}>
            <View style={{ alignSelf: "center", width: 36 * g.s, height: 4 * g.s, borderRadius: 2 * g.s, backgroundColor: withAlpha(CHIP_INK, 0.2) }} />
            <View style={{ height: 30 * g.s, borderRadius: 10 * g.s, backgroundColor: WIDGET_PAINTS.cream.low, justifyContent: "center", paddingHorizontal: 10 * g.s }}>
              <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiRegular, fontSize: 12 * g.s, color: CHIP_INK }}>
                Durus
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 * g.s, padding: 8 * g.s, borderRadius: 12 * g.s, backgroundColor: withAlpha(BLUE, 0.1) }}>
              <Image source={ICON} accessibilityIgnoresInvertColors style={{ width: 30 * g.s, height: 30 * g.s, borderRadius: 7 * g.s }} />
              <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: 13 * g.s, color: CHIP_INK }}>
                Durus
              </Text>
            </View>
          </Animated.View>
        </>
      ) : null}
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: sw, height: sh }, lockStyle]}>
        {b.step === 7 ? <MockLock m={m} now={now} w={sw} h={sh} /> : null}
      </Animated.View>
      <Finger f={finger} color={b.step === 6 ? APP.glow : WHITE} size={30 * g.s} />
    </>
  );

  const steps = (lines: string[]) => (
    /* All stay on screen, the one being acted out brightest, so nothing is gone before it is read. */
    <View style={{ gap: 4, alignSelf: "center" }}>
      {lines.map((l, i) => (
        <Step key={l} floor={lit.v} at={add.v} i={i} n={i + 1}>
          {l}
        </Step>
      ))}
    </View>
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
    { title: "Prayed? Tap its dot.", line: steps(["Tap once if you prayed it late.", "Tap again if it was on time."]) },
    { title: "Wide, small, or in Arabic.", line: <Line>{"The Prayer sky shows the next prayer's name in Arabic."}</Line> },
    { title: "Make it yours.", line: <Line>Colors, backgrounds, a crescent or stars, Arabic names, and what it shows.</Line> },
    {
      title: "In the widget studio.",
      line: (
        <View style={{ alignItems: "center", gap: 6 }}>
          {steps(["Open Durus and go to Barakah.", "Tap Widgets.", "Pick colors, a background, and more."])}
        </View>
      ),
    },
    { title: "Even when it is locked.", line: <Line>Press and hold the Lock Screen, tap Customize, and add Durus there.</Line> },
    { title: "Add yours.", line: steps(["Press and hold an empty spot.", "Tap Edit, then Add Widget.", "Search for Durus and pick a size."]) },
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

        {/* The phone; the view can move in close, so what spills past this space is cut off. */}
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          <Animated.View style={[{ transformOrigin: [zx, zy, 0] }, z]}>
            <Phone pw={pw} ph={ph} now={now} dark={b.step === 7}>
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
            <Rise delay={b.step === 2 || b.step >= 6 || b.step === 3 ? 300 : 900} from={8}>
              {h.line}
            </Rise>
          )}
        </View>
      </View>

      <Foot p={P} b={b} dwell={HOME_DWELL} />
    </FilmPage>
  );
}

