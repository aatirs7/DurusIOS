import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Text } from "@/components/Text";
import { usePrayer } from "@/state/prayer";
import { MARGIN, space } from "@/theme/layout";
import { WIDGET_ACCENTS, WIDGET_PAINTS, withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { LookSwatch, MockLock, MockMedium, MockSky, MockSmall, mockDressed, mockMoment, mockSky } from "@/widgets/Mock";
import { customSky, designFor } from "@/widgets/style";

import { ADD_STEPS, FilmPage, Foot, Layer, LOCK_HOW, MADE, NotNow, Point, Rise, useBeats, useCues, useNow, useRun, WidgetsPill, type Palette } from "./core";

/*
  Take two, "One widget": a light page set like a magazine, serif words
  and big chapter numbers. One widget stays in the middle the whole way
  and changes with each chapter: it is read, marked, resized, repainted,
  and carried to the Lock Screen.
*/

export const CARRY_DWELL = [3800, 2400, 2800, 4000, 4600, 2200, 2600];

const PAGE = WIDGET_PAINTS.cream;
const BLUE = WIDGET_ACCENTS.blue!.light;
const P: Palette = { ink: PAGE.ink, soft: PAGE.soft, faint: PAGE.low, accent: BLUE, button: PAGE.ink, buttonInk: PAGE.top, dark: false };
const SERIF = "Georgia";

const CHAPTERS = [
  { n: "", name: "", title: "" },
  { n: "01", name: "Glance", title: "The next prayer, before you look for it." },
  { n: "02", name: "Mark", title: "Prayed? Tap the dot." },
  { n: "03", name: "Size", title: "Three shapes. One purpose." },
  { n: "04", name: "Style", title: "Make it yours." },
  { n: "05", name: "Lock", title: "On the Lock Screen too." },
  { n: "06", name: "Add", title: "Ten seconds to set up." },
];

function Page({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="carryPage" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={PAGE.top} />
          <Stop offset="1" stopColor={PAGE.low} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill="url(#carryPage)" />
    </Svg>
  );
}

/* A line drawn out from the middle, under the word. */
function Rule({ w, delay }: { w: number; delay: number }) {
  const v = useRun(1, 900, delay, 0, "out");
  const a = useAnimatedStyle(() => ({ width: v.value * w }));
  return <Animated.View style={[{ height: 2, borderRadius: 1, backgroundColor: BLUE, alignSelf: "center" }, a]} />;
}

/* One of the size names, bright while its shape is the one shown. */
function SizeName({ i, at, children }: { i: number; at: SharedValue<number>; children: string }) {
  const a = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.abs(at.value - i)) * 0.7 }));
  return (
    <Animated.View style={a}>
      <Text style={{ color: PAGE.ink, fontFamily: FONTS.uiMedium, fontSize: 15, textAlign: "center" }} maxFontSizeMultiplier={1.15}>
        {children}
      </Text>
    </Animated.View>
  );
}

/* The studio's swatches, with a ring that moves to the one being worn. */
function Swatches({ at, size }: { at: SharedValue<number>; size: number }) {
  const gap = 12;
  const ring = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, Math.min(MADE.length - 1, at.value)) * (size + gap) - 4 }] }));
  return (
    <View style={{ flexDirection: "row", gap, paddingVertical: 4 }}>
      {MADE.map((st, i) => (
        <LookSwatch key={i} sky={customSky(st)} size={size} />
      ))}
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: size + 8, height: size + 8, borderRadius: (size + 8) / 2, borderWidth: 2, borderColor: PAGE.ink }, ring]} />
    </View>
  );
}

export function CarryFilm() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const b = useBeats(CARRY_DWELL);
  const now = useNow();
  const sharedLook = usePrayer((st) => st.widgetLook ?? null);
  const sharedStyle = usePrayer((st) => st.widgetStyle ?? null);
  const designs = usePrayer((st) => st.widgetDesigns ?? null);
  const [marks, setMarks] = useState<number[]>([0, 0, 0, 0, 0]);

  const m = mockMoment(now);
  const wide = designFor("wide", designs, sharedLook, sharedStyle);
  const tiny = designFor("small", designs, sharedLook, sharedStyle);
  const arch = designFor("sky", designs, sharedLook, sharedStyle);
  const room = height - insets.top - insets.bottom - 380;
  const w = Math.max(230, Math.min(width - MARGIN * 2, 340, room * 1.9));
  const sq = Math.min(w * 0.56, room * 0.9);

  const sizes = useRun(2, 2800, 700, b.step, "inOut");
  const made = useRun(MADE.length - 1, (MADE.length - 1) * 680, 500, b.step, "inOut");

  useCues(b.step, {
    2: [
      [0, () => setMarks([0, 0, 0, 0, 0])],
      [900, () => setMarks([1, 0, 0, 0, 0])],
      [1400, () => setMarks([1, 1, 0, 0, 0])],
      [1900, () => setMarks([1, 1, 1, 0, 0])],
    ],
  });

  const ch = CHAPTERS[b.step];

  const hero = (() => {
    if (b.step === 1 || b.step === 2) {
      return (
        <Rise delay={b.step === 1 ? 350 : 0} from={b.step === 1 ? 26 : 0} scale={b.step === 1 ? 0.94 : 1} dur={800}>
          <MockMedium m={mockDressed(m, wide.style)} sky={mockSky(m, wide.look, wide.style)} now={now} w={w} marks={b.step === 2 ? marks : [0, 0, 0, 0, 0]} style={wide.style} />
        </Rise>
      );
    }
    if (b.step === 3) {
      return (
        <View style={{ alignItems: "center", gap: space(2) }}>
          <View style={{ width: w, height: Math.max(w * 0.47, sq), alignItems: "center", justifyContent: "center" }}>
            <Layer j={0} at={sizes}>
              <MockMedium m={mockDressed(m, wide.style)} sky={mockSky(m, wide.look, wide.style)} now={now} w={w} marks={[1, 1, 0, 0, 0]} style={wide.style} />
            </Layer>
            <Layer j={1} at={sizes} zoom>
              <MockSmall m={mockDressed(m, tiny.style)} sky={mockSky(m, tiny.look, tiny.style)} now={now} w={sq} marks={[1, 1, 0, 0, 0]} style={tiny.style} />
            </Layer>
            <Layer j={2} at={sizes} zoom>
              <MockSky m={m} sky={mockSky(m, arch.look, arch.style)} now={now} w={sq} style={arch.style} />
            </Layer>
          </View>
          <View style={{ flexDirection: "row", gap: space(2.5) }}>
            <SizeName i={0} at={sizes}>
              Wide
            </SizeName>
            <SizeName i={1} at={sizes}>
              Small
            </SizeName>
            <SizeName i={2} at={sizes}>
              Prayer sky
            </SizeName>
          </View>
        </View>
      );
    }
    if (b.step === 4) {
      return (
        <View style={{ alignItems: "center", gap: space(2) }}>
          <View>
            {MADE.map((st, j) => (
              <Layer key={j} j={j} at={made} zoom>
                <MockMedium m={mockDressed(m, st)} sky={customSky(st)} now={now} w={w} marks={[1, 1, 0, 0, 0]} style={st} />
              </Layer>
            ))}
          </View>
          <Swatches at={made} size={Math.min(30, (w - 60) / MADE.length)} />
          <Rise delay={3300} from={8}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space(1) }}>
              <Text style={{ color: PAGE.soft, fontSize: 15 }} maxFontSizeMultiplier={1.15}>
                On Barakah, tap
              </Text>
              <WidgetsPill ink={BLUE} fill={withAlpha(PAGE.top, 0.9)} />
            </View>
          </Rise>
        </View>
      );
    }
    if (b.step === 5) {
      return (
        <Rise delay={350} from={26} scale={0.94} dur={800}>
          <MockLock m={m} now={now} w={w} h={Math.min(w * 0.62, room)} style={sharedStyle} />
        </Rise>
      );
    }
    return (
      <View style={{ gap: space(2), width: Math.min(width - MARGIN * 2, 360) }}>
        {ADD_STEPS.map((t, i) => (
          <Rise key={t} delay={300 + i * 550} from={14}>
            <Point n={i + 1} p={P}>
              {t}
            </Point>
          </Rise>
        ))}
        <Rise delay={2000} from={8}>
          <Text style={{ color: PAGE.soft, textAlign: "center", fontSize: 15 }} maxFontSizeMultiplier={1.15}>
            {LOCK_HOW}
          </Text>
        </Rise>
      </View>
    );
  })();

  const captions = [
    "",
    "Its name, a countdown and today's five times, on your Home Screen.",
    "Mark each prayer as prayed, right from the widget.",
    "The Prayer sky shows the next prayer's name in Arabic.",
    "Colors, a background, a crescent or stars, and what each one shows.",
    "The next prayer by the clock, as a card, or in a small circle.",
    b.hasPlace ? "Your city is set, so the times are ready." : "Set your city first, so the times are yours.",
  ];

  return (
    <FilmPage dark={false} background={<Page width={width} height={height} />}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: MARGIN, minHeight: 44 }}>
        <Text accessibilityLabel={`Step ${b.step + 1} of ${b.count}`} style={{ flex: 1, color: PAGE.soft, fontFamily: FONTS.uiMedium, fontSize: 13, letterSpacing: 1.5, fontVariant: ["tabular-nums"] }} maxFontSizeMultiplier={1.1}>
          {b.step === 0 ? "DURUS" : `${ch.n} / 06`}
        </Text>
        <NotNow p={P} onPress={b.close} />
      </View>

      <View key={b.step} style={{ flex: 1 }}>
        {b.step === 0 ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space(4), paddingHorizontal: MARGIN }}>
            <View style={{ alignItems: "center", gap: space(0.75) }}>
              <Rise delay={400} from={8}>
                <Text style={{ color: PAGE.soft, fontFamily: FONTS.uiMedium, fontSize: 14, letterSpacing: 4, textAlign: "center" }} maxFontSizeMultiplier={1.1}>
                  INTRODUCING
                </Text>
              </Rise>
              <Rise delay={900} from={18} scale={0.94} dur={1200}>
                <Text accessibilityRole="header" style={{ color: PAGE.ink, fontFamily: SERIF, fontStyle: "italic", fontSize: 76, lineHeight: 88, letterSpacing: -1.5, textAlign: "center" }} maxFontSizeMultiplier={1}>
                  Widgets
                </Text>
              </Rise>
              <Rule w={120} delay={1900} />
              <Rise delay={2300} from={8}>
                <Text style={{ color: BLUE, fontFamily: SERIF, fontSize: 22, textAlign: "center", marginTop: space(0.75) }} maxFontSizeMultiplier={1.1}>
                  for Durus.
                </Text>
              </Rise>
            </View>
            <Rise delay={2700} from={40} scale={0.9} dur={900}>
              <MockSmall m={mockDressed(m, MADE[0])} sky={customSky(MADE[0])} now={now} w={Math.min(150, room * 0.5)} marks={[1, 1, 0, 0, 0]} style={MADE[0]} />
            </Rise>
          </View>
        ) : (
          <>
            {/* The chapter's number, very large and faint, behind everything. */}
            <View pointerEvents="none" style={{ position: "absolute", right: MARGIN * 0.5, top: -space(2) }}>
              <Rise delay={0} x={40} from={0} dur={900}>
                <Text style={{ color: withAlpha(PAGE.ink, 0.06), fontFamily: SERIF, fontSize: 190, lineHeight: 210 }} maxFontSizeMultiplier={1}>
                  {ch.n}
                </Text>
              </Rise>
            </View>
            <View style={{ paddingHorizontal: MARGIN, paddingTop: space(2), gap: space(0.75) }}>
              <Rise delay={0} x={-16} from={0}>
                <Text style={{ color: BLUE, fontFamily: FONTS.uiMedium, fontSize: 13, letterSpacing: 2, textAlign: "center" }} maxFontSizeMultiplier={1.1}>
                  {`${ch.n}  ${ch.name.toUpperCase()}`}
                </Text>
              </Rise>
              <Rise delay={120} from={16} dur={700}>
                <Text accessibilityRole="header" style={{ color: PAGE.ink, fontFamily: SERIF, fontSize: 32, lineHeight: 39, textAlign: "center" }} maxFontSizeMultiplier={1.1}>
                  {ch.title}
                </Text>
              </Rise>
            </View>
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: MARGIN }}>{hero}</View>
            <Rise delay={b.step === 6 ? 2300 : 1000} from={8}>
              <Text style={{ color: PAGE.soft, fontSize: 16, lineHeight: 23, textAlign: "center", paddingHorizontal: MARGIN * 1.4, paddingBottom: space(1.5) }} maxFontSizeMultiplier={1.15}>
                {captions[b.step]}
              </Text>
            </Rise>
          </>
        )}
      </View>

      <Foot p={P} b={b} dwell={CARRY_DWELL} />
    </FilmPage>
  );
}
