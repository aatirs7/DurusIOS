import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { Arabic } from "@/components/Arabic";
import { Text } from "@/components/Text";
import { usePrayer } from "@/state/prayer";
import { MARGIN, space } from "@/theme/layout";
import { WIDGET_ACCENTS, WIDGET_PAINTS, WIDGET_SKIES, withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { MockLock, MockMedium, MockSky, MockSmall, mockDressed, mockMoment, mockSky } from "@/widgets/Mock";
import { customSky, designFor } from "@/widgets/style";

import { ADD_STEPS, FilmPage, Finger, Foot, Layer, LOCK_HOW, MADE, momentFor, NotNow, Point, Rise, skyOf, useBeats, useCues, useFinger, useNow, useRun, WidgetsPill, type Palette } from "./core";

/*
  Take one, "Night stage": a dark stage like a launch film. Stars come
  out, a crescent draws itself, and the word arrives large. Then one idea
  a beat, each said in a few big words with one widget lit under it, and
  the day passing across the widget's sky from Fajr to Isha.
*/

export const STAGE_DWELL = [3800, 2600, 5800, 3000, 2400, 4200, 2200, 3000];

const NIGHT = WIDGET_SKIES[0];
const GOLD = WIDGET_ACCENTS.gold!.dark;
const P: Palette = { ink: NIGHT.ink, soft: NIGHT.soft, faint: WIDGET_PAINTS.slate.low, accent: GOLD, button: GOLD, buttonInk: WIDGET_PAINTS.midnight.top, dark: true };
const ARABIC = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];

const AnimatedPath = Animated.createAnimatedComponent(Path);

/* The same scatter of stars every time. */
const STARS = Array.from({ length: 54 }, (_, i) => {
  const r = (n: number) => {
    const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  return { x: r(1), y: r(2) * 0.72, s: 0.5 + r(3) * 1.3, o: 0.35 + r(4) * 0.6 };
});

function Sky({ width, height }: { width: number; height: number }) {
  const o = useRun(1, 1800, 100, 0, "out");
  const stars = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <>
      <Svg width={width} height={height} style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id="stageSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={WIDGET_PAINTS.charcoal.top} />
            <Stop offset="0.55" stopColor={WIDGET_PAINTS.midnight.top} />
            <Stop offset="1" stopColor={NIGHT.top} />
          </LinearGradient>
          <RadialGradient id="stageGlow" cx="50%" cy="100%" rx="70%" ry="38%">
            <Stop offset="0" stopColor={GOLD} stopOpacity="0.16" />
            <Stop offset="1" stopColor={GOLD} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill="url(#stageSky)" />
        <Ellipse cx={width / 2} cy={height} rx={width * 0.9} ry={height * 0.4} fill="url(#stageGlow)" />
      </Svg>
      <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, stars]}>
        <Svg width={width} height={height}>
          {STARS.map((st, i) => (
            <Circle key={i} cx={st.x * width} cy={st.y * height} r={st.s} fill={NIGHT.ink} opacity={st.o} />
          ))}
        </Svg>
      </Animated.View>
    </>
  );
}

/* The crescent, drawn as a line and then filled. */
function Crescent({ size }: { size: number }) {
  const draw = useRun(1, 1900, 300, 0, "inOut");
  const fill = useRun(1, 900, 1900, 0, "out");
  const line = useAnimatedProps(() => ({ strokeDashoffset: 70 * (1 - draw.value) }));
  const solid = useAnimatedProps(() => ({ fillOpacity: fill.value }));
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <AnimatedPath d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill={GOLD} animatedProps={solid} />
      <AnimatedPath d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" stroke={GOLD} strokeWidth={0.6} strokeLinejoin="round" fill="none" strokeDasharray={70} animatedProps={line} />
    </Svg>
  );
}

/* A band of light that crosses a widget once, as if a lamp passed over it. */
function Sweep({ w, h, r, delay }: { w: number; h: number; r: number; delay: number }) {
  const v = useRun(1, 1100, delay, 0, "inOut");
  const band = useAnimatedStyle(() => ({ opacity: v.value > 0 && v.value < 1 ? 1 : 0, transform: [{ translateX: -w * 0.6 + v.value * w * 1.7 }, { rotate: "18deg" }] }));
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h, borderRadius: r, overflow: "hidden" }}>
      <Animated.View style={[{ position: "absolute", top: -h * 0.5, width: w * 0.22, height: h * 2, backgroundColor: withAlpha(NIGHT.ink, 0.16) }, band]} />
    </View>
  );
}

/* The words of a beat: a small gold line, then the big words, line by line. */
function Head({ eyebrow, lines, size = 38 }: { eyebrow: string; lines: string[]; size?: number }) {
  return (
    <View style={{ alignItems: "center", paddingHorizontal: MARGIN, paddingTop: space(1.5) }}>
      <Rise delay={0} from={8}>
        <Text style={{ color: GOLD, fontFamily: FONTS.uiMedium, fontSize: 13, letterSpacing: 2, textAlign: "center" }} maxFontSizeMultiplier={1.1}>
          {eyebrow.toUpperCase()}
        </Text>
      </Rise>
      {lines.map((l, i) => (
        <Rise key={l} delay={120 + i * 260} from={22} dur={700}>
          <Text accessibilityRole={i === 0 ? "header" : undefined} style={{ color: NIGHT.ink, fontFamily: FONTS.uiMedium, fontSize: size, lineHeight: size * 1.12, letterSpacing: -0.8, textAlign: "center" }} maxFontSizeMultiplier={1}>
            {l}
          </Text>
        </Rise>
      ))}
    </View>
  );
}

function Caption({ children, delay = 900 }: { children: string; delay?: number }) {
  return (
    <Rise delay={delay} from={8}>
      <Text style={{ color: NIGHT.soft, fontSize: 16, lineHeight: 23, textAlign: "center", paddingHorizontal: MARGIN * 1.4 }} maxFontSizeMultiplier={1.15}>
        {children}
      </Text>
    </Rise>
  );
}

export function StageFilm() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const b = useBeats(STAGE_DWELL);
  const now = useNow();
  const sharedLook = usePrayer((st) => st.widgetLook ?? null);
  const sharedStyle = usePrayer((st) => st.widgetStyle ?? null);
  const designs = usePrayer((st) => st.widgetDesigns ?? null);
  const [marks, setMarks] = useState<number[]>([0, 0, 0, 0, 0]);
  const finger = useFinger();

  const m = mockMoment(now);
  const wide = designFor("wide", designs, sharedLook, sharedStyle);
  const tiny = designFor("small", designs, sharedLook, sharedStyle);
  const arch = designFor("sky", designs, sharedLook, sharedStyle);
  const room = height - insets.top - insets.bottom - 360;
  const w = Math.max(230, Math.min(width - MARGIN * 2, 340, room * 1.9));
  /* The sizes beat stacks a wide widget over two small ones: it must fit the room too. */
  const w4 = Math.max(200, Math.min(w, (room - 6) / 0.97));
  const small = (w4 - 12) / 2;
  const tapW = Math.min(w * 0.66, room * 0.95, 230);

  /* Where the dots of the tapped widget sit, as MockSmall lays them out. */
  const k = tapW / 158;
  const d = 17 * k * 0.82;
  const gap = 9 * k * 0.82;
  const row = 5 * d + 4 * gap;
  const dotX = (i: number) => tapW / 2 - row / 2 + d / 2 + i * (d + gap);
  const dotY = tapW - 14 * k - 7 * k;

  const day = useRun(4.999, 5200, 500, b.step, "inOut", true);
  const made = useRun(MADE.length - 0.001, MADE.length * 650, 300, b.step, "inOut", true);

  useCues(b.step, {
    3: [
      [0, () => { finger.reset(); setMarks([0, 0, 0, 0, 0]); }],
      [700, () => finger.go(dotX(0), dotY + 26)],
      [1250, () => finger.tap()],
      [1380, () => setMarks([1, 0, 0, 0, 0])],
      [1800, () => finger.go(dotX(1), dotY + 26, 380)],
      [2250, () => finger.tap()],
      [2380, () => setMarks([1, 1, 0, 0, 0])],
      [2900, () => finger.away()],
    ],
  });

  const day5 = [0, 1, 2, 3, 4].map((i) => momentFor(m, i, now));

  const beat = (() => {
    if (b.step === 0) {
      return (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space(2.5) }}>
          <Crescent size={Math.min(110, room * 0.34)} />
          <View style={{ alignItems: "center" }}>
            <Rise delay={1200} from={10}>
              <Text style={{ color: NIGHT.soft, fontSize: 19, letterSpacing: 3, textAlign: "center", fontFamily: FONTS.uiMedium }} maxFontSizeMultiplier={1.1}>
                INTRODUCING
              </Text>
            </Rise>
            <Rise delay={1700} from={14} scale={0.88} dur={1300}>
              <Text accessibilityRole="header" style={{ color: NIGHT.ink, fontFamily: FONTS.uiMedium, fontSize: 76, lineHeight: 86, letterSpacing: -2, textAlign: "center" }} maxFontSizeMultiplier={1}>
                Widgets
              </Text>
            </Rise>
            <Rise delay={2800} from={8}>
              <Text style={{ color: GOLD, fontSize: 21, textAlign: "center", fontFamily: FONTS.uiMedium }} maxFontSizeMultiplier={1.1}>
                for Durus.
              </Text>
            </Rise>
          </View>
        </View>
      );
    }
    if (b.step === 1) {
      return (
        <>
          <Head eyebrow="Prayer times" lines={["The next prayer,", "at a glance."]} />
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Rise delay={650} from={30} scale={0.9} dur={900}>
              <View>
                <MockMedium m={mockDressed(m, wide.style)} sky={mockSky(m, wide.look, wide.style)} now={now} w={w} marks={[0, 0, 0, 0, 0]} style={wide.style} />
                <Sweep w={w} h={w * 0.47} r={22 * (w / 330)} delay={1500} />
              </View>
            </Rise>
          </View>
          <Caption>On your Home Screen, counting down, without opening the app.</Caption>
        </>
      );
    }
    if (b.step === 2) {
      return (
        <>
          <Head eyebrow="All day" lines={["It follows", "the sun."]} />
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            {/* The name of the prayer, very large and faint, behind the widget. */}
            <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
              {ARABIC.map((a, j) => (
                <Layer key={a} j={j} at={day}>
                  <Arabic variant="title" numberOfLines={1} style={{ color: withAlpha(GOLD, 0.16), fontSize: Math.min(120, width * 0.28), lineHeight: Math.min(120, width * 0.28) * 1.75 }} maxFontSizeMultiplier={1}>
                    {a}
                  </Arabic>
                </Layer>
              ))}
            </View>
            <View>
              {day5.map((mm, j) => (
                <Layer key={j} j={j} at={day} zoom>
                  <MockMedium m={mm} sky={skyOf(mm)} now={now} w={w} marks={[1, 1, 1, 1, 1].map((x, i) => (i < j ? x : 0))} />
                </Layer>
              ))}
            </View>
          </View>
          <Caption delay={600}>Its sky turns with the day, from Fajr to Isha.</Caption>
        </>
      );
    }
    if (b.step === 3) {
      return (
        <>
          <Head eyebrow="Right from the widget" lines={["Tap.", "Prayed."]} size={44} />
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Rise delay={200} from={20} scale={0.94}>
              <View style={{ width: tapW, height: tapW + 40 }}>
                <MockSmall m={mockDressed(m, tiny.style)} sky={mockSky(m, tiny.look, tiny.style)} now={now} w={tapW} marks={marks} style={tiny.style} />
                <Finger f={finger} color={NIGHT.ink} />
              </View>
            </Rise>
          </View>
          <Caption>Tap a dot to mark a prayer as prayed, without opening the app.</Caption>
        </>
      );
    }
    if (b.step === 4) {
      return (
        <>
          <Head eyebrow="Sizes" lines={["Small. Wide.", "In Arabic."]} />
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12 }}>
            <Rise delay={500} from={26} scale={0.92}>
              <MockMedium m={mockDressed(m, wide.style)} sky={mockSky(m, wide.look, wide.style)} now={now} w={w4} marks={[1, 1, 0, 0, 0]} style={wide.style} />
            </Rise>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Rise delay={850} from={26} scale={0.92}>
                <MockSmall m={mockDressed(m, tiny.style)} sky={mockSky(m, tiny.look, tiny.style)} now={now} w={small} marks={[1, 1, 0, 0, 0]} style={tiny.style} />
              </Rise>
              <Rise delay={1200} from={26} scale={0.92}>
                <MockSky m={m} sky={mockSky(m, arch.look, arch.style)} now={now} w={small} style={arch.style} />
              </Rise>
            </View>
          </View>
          <Caption delay={1500}>{"The Prayer sky shows the next prayer's name in Arabic."}</Caption>
        </>
      );
    }
    if (b.step === 5) {
      return (
        <>
          <Head eyebrow="Widget studio" lines={["Yours to", "design."]} />
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space(2) }}>
            <View>
              {[...MADE, MADE[0]].map((st, j) => (
                <Layer key={j} j={j} at={made} zoom>
                  <MockMedium m={mockDressed(m, st)} sky={customSky(st)} now={now} w={w} marks={[1, 1, 0, 0, 0]} style={st} />
                </Layer>
              ))}
            </View>
            <Rise delay={2200} from={10}>
              <View style={{ alignItems: "center", gap: space(0.75) }}>
                <Text style={{ color: NIGHT.soft, textAlign: "center", fontSize: 15 }} maxFontSizeMultiplier={1.15}>
                  Find it on Barakah: tap
                </Text>
                <WidgetsPill ink={GOLD} fill={withAlpha(NIGHT.ink, 0.06)} />
              </View>
            </Rise>
          </View>
          <Caption delay={1200}>Colors, a background, a crescent or stars, and what each one shows.</Caption>
        </>
      );
    }
    if (b.step === 6) {
      return (
        <>
          <Head eyebrow="Lock Screen" lines={["Before you", "even unlock."]} />
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Rise delay={600} from={30} scale={0.9} dur={900}>
              <MockLock m={m} now={now} w={w} h={Math.min(w * 0.62, room)} style={sharedStyle} />
            </Rise>
          </View>
          <Caption delay={1200}>The next prayer by the clock, as a card, or in a small circle.</Caption>
        </>
      );
    }
    return (
      <>
        <Head eyebrow="Add one" lines={["Ten seconds."]} size={44} />
        <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: MARGIN }}>
          <View style={{ gap: space(2), alignSelf: "center", width: Math.min(width - MARGIN * 2, 360) }}>
            {ADD_STEPS.map((t, i) => (
              <Rise key={t} delay={400 + i * 550} from={14}>
                <Point n={i + 1} p={P}>
                  {t}
                </Point>
              </Rise>
            ))}
            <Rise delay={2100} from={8}>
              <Text style={{ color: NIGHT.soft, textAlign: "center", fontSize: 15 }} maxFontSizeMultiplier={1.15}>
                {LOCK_HOW}
              </Text>
            </Rise>
          </View>
        </View>
        <Caption delay={2300}>{b.hasPlace ? "Your city is set, so the times are ready." : "Set your city first, so the times are yours."}</Caption>
      </>
    );
  })();

  return (
    <FilmPage dark background={<Sky width={width} height={height} />}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space(1.5), paddingHorizontal: MARGIN, minHeight: 44 }}>
        <View style={{ flex: 1, flexDirection: "row", gap: 4 }} accessibilityLabel={`Step ${b.step + 1} of ${b.count}`}>
          {STAGE_DWELL.map((_, i) => (
            <View key={i} style={{ flex: 1, height: 3, borderRadius: 1.5, backgroundColor: i <= b.step ? GOLD : withAlpha(NIGHT.ink, 0.16) }} />
          ))}
        </View>
        <NotNow p={P} onPress={b.close} />
      </View>
      {/* Each beat is drawn fresh, so it plays from its start. */}
      <View key={b.step} style={{ flex: 1, paddingBottom: space(1.5) }}>
        {beat}
      </View>
      <Foot p={P} b={b} dwell={STAGE_DWELL} />
    </FilmPage>
  );
}
