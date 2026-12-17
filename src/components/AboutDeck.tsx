import { useRef, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Defs, Line, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { GlassCard } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { cityOf, thoughts, type AboutPart, type AboutStep, type AboutView } from "@/quran/about";
import { MARGIN, space } from "@/theme/layout";
import { THEMES, withAlpha, type Hex } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

/*
  About a surah as cards to swipe through, one topic on each, read a step at a
  time by tapping (owner, 17 Dec: "click through, then swipe"), with a
  picture of what it says (owner, 17 Dec: "a visual way", not a document):
  Makkah and Madinah for where, the 114 in the order they came for when, the
  surah as a ribbon for what is inside, its name written large. The words are
  Quran Foundation's, parted into steps and never changed. The cards are
  glass over a soft bloom of colour, the picture in the same place on each.
*/
export const STORY = "The story";
export const INSIDE = "What's inside";
export const NAME = "Its name";

type Colors = { page: string; ink: string; soft: string; rule: string; accent: string; dark: boolean };
type Look = { kind: "where"; city: ReturnType<typeof cityOf> } | { kind: "when"; order: number | null } | { kind: "count"; n: number } | { kind: "name"; ar: string } | { kind: "step"; step: AboutStep } | { kind: "icon"; d: string };
export type AboutCard = { look: Look; label: string | null; texts: string[] };

const BOOK = "M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V20";
const ASK = "M9 9.2a3 3 0 1 1 4.3 2.7c-.9.5-1.3 1-1.3 2.1M12 17.3v.2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z";
const STAR = "M12 3.5l2.5 5.3 5.8.7-4.3 4 1.2 5.8L12 16.4l-5.2 2.9L8 13.5l-4.3-4 5.8-.7z";

export function aboutCards(view: AboutView, meta: { ar: string; ayahs: number }): Record<string, AboutCard[]> {
  const deal = (look: Look, label: string | null, text: string): AboutCard[] => {
    const texts = thoughts(text);
    return texts.length > 0 ? [{ look, label, texts }] : [];
  };
  const lookOf = (p: AboutPart): Look =>
    p.label === "Where"
      ? { kind: "where", city: cityOf(p.text) }
      : p.label === "When"
        ? { kind: "when", order: view.order }
        : p.label === "Ayah Count"
          ? { kind: "count", n: meta.ayahs }
          : p.label === null
            ? { kind: "name", ar: meta.ar }
            : { kind: "icon", d: p.label === "Virtue" ? STAR : ASK };
  return {
    [NAME]: view.name.flatMap((p) => deal(lookOf(p), p.label, p.text)),
    [STORY]: [...view.story.flatMap((p) => deal(p.label === null ? { kind: "icon", d: BOOK } : lookOf(p), p.label ?? "Background", p.text)), ...(view.rest ? deal({ kind: "icon", d: BOOK }, "What it is about", view.rest) : [])],
    [INSIDE]: view.inside.map((x) => ({ look: { kind: "step", step: x }, label: x.head, texts: [x.text] })),
  };
}

const fade = (c: string, alpha: number) => withAlpha(c as Hex, alpha);
const GAP = 10;
const PAD = 22;
/*
  Every card rests in the middle of the screen, the first and the last too, so
  its words line up with the page above (owner, 17 Dec). This is the room on
  each side of it, where the next one shows. The cards hold still: nothing
  moves but a swipe.
*/
const SIDE = MARGIN + 10;

export function AboutDeck({ cards, last, colors, onAyah }: { cards: AboutCard[]; last: number; colors: Colors; onAyah: (ayah: number) => void }) {
  const { width } = useWindowDimensions();
  const side = cards.length > 1 ? SIDE : MARGIN;
  const one = width - side * 2;
  const step = one + GAP;
  const list = useRef<ScrollView>(null);
  const [at, setAt] = useState(0);
  const go = (i: number) => {
    haptics.select();
    setAt(i);
    list.current?.scrollTo({ x: i * step, animated: true });
  };
  const steps = cards.flatMap((c) => (c.look.kind === "step" ? [c.look.step] : []));
  return (
    <View style={{ gap: space(1.5) }}>
      {steps.some((x) => x.spans.length > 0) ? <Ribbon steps={steps} at={at} last={last} colors={colors} onStep={go} /> : null}
      <View>
        <Bloom colors={colors} width={width} />
        {/* As tall as its tallest card, so nothing under it moves while swiping. */}
          <ScrollView
            ref={list}
            horizontal
            testID="about-deck"
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={step}
            snapToAlignment="start"
            disableIntervalMomentum
            scrollEventThrottle={32}
            onScroll={(e) => {
              const i = Math.max(0, Math.min(cards.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
              if (i !== at) setAt(i);
            }}
            style={{ marginHorizontal: -MARGIN, flexGrow: 0, overflow: "visible" }}
            contentContainerStyle={{ paddingHorizontal: side, gap: GAP }}
          >
            {cards.map((c, i) => (
              <GlassCard key={i} dark={colors.dark} fill={fade(colors.dark ? colors.ink : colors.page, colors.dark ? 0.07 : 0.62)} edge={fade(colors.dark ? colors.ink : colors.accent, 0.14)} style={{ width: one, borderRadius: 30, padding: PAD, gap: space(2) }}>
                <Topic card={c} colors={colors} width={one - PAD * 2} onEnd={i + 1 < cards.length ? () => go(i + 1) : undefined} />
                {c.look.kind === "step" && c.look.step.from ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Go to ayah ${c.look.step.from}`}
                    hitSlop={8}
                    onPress={() => {
                      haptics.select();
                      if (c.look.kind === "step" && c.look.step.from) onAyah(c.look.step.from);
                    }}
                    style={{ alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, backgroundColor: fade(colors.accent, 0.12), paddingVertical: 8, paddingHorizontal: 14 }}
                  >
                    <Text variant="label" style={{ color: colors.accent }}>{`Go to ayah ${c.look.step.from}`}</Text>
                    <Svg width={12} height={12} viewBox="0 0 24 24">
                      <Path d="M5 12h14M13 6l6 6-6 6" stroke={colors.accent} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    </Svg>
                  </Pressable>
                ) : null}
              </GlassCard>
            ))}
          </ScrollView>
      </View>
      {cards.length > 1 ? (
        <View accessible accessibilityLabel={`Card ${at + 1} of ${cards.length}`} style={{ flexDirection: "row", justifyContent: "center", gap: 5 }}>
          {cards.map((_, i) => (
            <View key={i} style={{ width: i === at ? 16 : 5, height: 5, borderRadius: 3, backgroundColor: i === at ? colors.accent : colors.rule }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/*
  A card's topic, a step at a time: a tap reads on, a tap near the left edge
  goes back, and after the last step a tap goes to the next card, as a swipe
  does. Every step is laid out in the one place, so the card is as tall as the
  longest and never changes size; only the one being read is seen.
*/
function Topic({ card, colors, width, onEnd }: { card: AboutCard; colors: Colors; width: number; onEnd?: () => void }) {
  const [step, setStep] = useState(0);
  const n = card.texts.length;
  const body = (
    <>
      <Stage look={card.look} colors={colors} width={width} />
      <View style={{ gap: 6 }}>
        {card.label ? <Text style={{ color: colors.ink, fontFamily: FONTS.uiMedium, fontSize: 19, lineHeight: 25, textAlign: "center" }}>{card.label}</Text> : null}
        <View style={{ flexDirection: "row", alignItems: "flex-start", width }}>
          {card.texts.map((t, i) => (
            <Text
              key={i}
              accessibilityElementsHidden={i !== step}
              maxFontSizeMultiplier={1.3}
              style={{ width, marginRight: -width, flexShrink: 0, color: colors.ink, opacity: i === step ? 0.86 : 0, fontSize: 16, lineHeight: 24, textAlign: "center" }}
            >
              {t}
            </Text>
          ))}
        </View>
      </View>
    </>
  );
  /* In the middle of the card, so a short topic beside a long one leaves no empty half. */
  if (n === 1) return <View style={{ flex: 1, justifyContent: "center", gap: space(2) }}>{body}</View>;
  return (
    <Pressable
      testID="about-topic"
      accessibilityRole="button"
      accessibilityLabel={`${card.label ?? "About this surah"}, part ${step + 1} of ${n}. ${card.texts[step]}`}
      accessibilityHint="Reads on"
      onPress={(e) => {
        const back = e.nativeEvent.locationX < width * 0.25;
        if (back && step === 0) return;
        if (!back && step === n - 1 && onEnd) return onEnd();
        haptics.select();
        setStep(back ? step - 1 : (step + 1) % n);
      }}
      style={{ flex: 1, gap: space(2) }}
    >
      <View pointerEvents="none" style={{ flex: 1, justifyContent: "center", gap: space(2) }}>{body}</View>
      <View pointerEvents="none" style={{ alignItems: "center", gap: 8 }}>
        <Text variant="label" style={{ color: colors.accent, opacity: step < n - 1 ? 1 : 0 }}>
          Tap to read on
        </Text>
        <View style={{ flexDirection: "row", gap: 4, width: Math.min(width, n * 34) }}>
          {card.texts.map((_, i) => (
            <View key={i} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i <= step ? colors.accent : colors.rule }} />
          ))}
        </View>
      </View>
    </Pressable>
  );
}

/* The whole surah from first ayah to last; the part on the card is lit, and a tap on another goes to its card. */
function Ribbon({ steps, at, last, colors, onStep }: { steps: AboutStep[]; at: number; last: number; colors: Colors; onStep: (i: number) => void }) {
  const [w, setW] = useState(0);
  const now = steps[at]?.spans ?? [];
  const tap = (x: number) => {
    const ayah = 1 + (x / Math.max(1, w)) * last;
    let best = 0;
    let far = Infinity;
    steps.forEach((s, i) =>
      s.spans.forEach(([a, b]) => {
        const d = ayah < a ? a - ayah : ayah > b + 1 ? ayah - b - 1 : 0;
        if (d < far) [best, far] = [i, d];
      }),
    );
    onStep(best);
  };
  const bar = (a: number, b: number) => ({ left: ((a - 1) / last) * w, width: Math.max(6, ((b - a + 1) / last) * w - 2) });
  return (
    <View style={{ gap: 6 }}>
      <Pressable accessible={false} onPress={(e) => tap(e.nativeEvent.locationX)} onLayout={(e) => setW(e.nativeEvent.layout.width)} hitSlop={{ top: 10, bottom: 10 }} style={{ height: 14, justifyContent: "center" }}>
        <View pointerEvents="none" style={{ height: 8, borderRadius: 4, backgroundColor: colors.rule, opacity: 0.7 }} />
        {now.map(([a, b], i) => (
          <View key={i} pointerEvents="none" style={[{ position: "absolute", top: 0, height: 14, borderRadius: 7, backgroundColor: colors.accent }, bar(a, b)]} />
        ))}
      </Pressable>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text variant="label" style={{ color: colors.soft }}>
          1
        </Text>
        <Text variant="label" style={{ color: colors.soft }}>
          {String(last)}
        </Text>
      </View>
    </View>
  );
}

/* Soft colour behind the cards, for the glass to bend: the page's blue and a little gold, gone before its edges. */
function Bloom({ colors, width }: { colors: Colors; width: number }) {
  const gold = THEMES.dark.colors.saffron;
  /* The bright blue on a dark page and a light one: the deep lapis goes grey when thinned. */
  const blue = THEMES.dark.colors.lapis;
  const k = colors.dark ? 0.5 : 0.62;
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: -36, bottom: -36, left: -MARGIN, width }}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="bloomA" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={blue} stopOpacity={k} />
            <Stop offset="0.55" stopColor={blue} stopOpacity={k * 0.35} />
            <Stop offset="1" stopColor={blue} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="bloomB" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={gold} stopOpacity={k * 0.8} />
            <Stop offset="0.55" stopColor={gold} stopOpacity={k * 0.28} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={-10} y={0} width={85} height={72} fill="url(#bloomA)" />
        <Rect x={42} y={38} width={66} height={62} fill="url(#bloomB)" />
      </Svg>
    </View>
  );
}

/* The top of a card: its picture, the same height on every card of a kind, so what is under it starts on one line. */
function Stage({ look, colors, width }: { look: Look; colors: Colors; width: number }) {
  if (look.kind === "step") {
    if (!look.step.ayahs) return null;
    const one = /^\d+$/.test(look.step.ayahs);
    return (
      <View accessible accessibilityLabel={`Ayah ${look.step.ayahs}`} style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "center", gap: 8 }}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1, color: colors.accent, fontFamily: FONTS.uiMedium, fontSize: 36, lineHeight: 44 }}>
          {look.step.ayahs.replace(/(\d)-(\d)/g, "$1 to $2")}
        </Text>
        <Text variant="label" style={{ color: colors.soft }}>
          {one ? "ayah" : "ayahs"}
        </Text>
      </View>
    );
  }
  return (
    <View style={{ height: 124, alignItems: "center", justifyContent: "center" }}>
      <Picture look={look} colors={colors} width={width} />
    </View>
  );
}

function Picture({ look, colors, width }: { look: Look; colors: Colors; width: number }) {
  if (look.kind === "step") return null;
  if (look.kind === "name")
    return (
      <Text selectable={false} maxFontSizeMultiplier={1.2} style={{ color: colors.accent, fontFamily: FONTS.arabicRegular, fontSize: 60, lineHeight: 112, textAlign: "center", writingDirection: "rtl" }}>
        {look.ar}
      </Text>
    );
  if (look.kind === "count") return <Text style={{ color: colors.accent, fontFamily: FONTS.uiMedium, fontSize: 72, lineHeight: 84 }}>{String(look.n)}</Text>;
  if (look.kind === "icon")
    return (
      <View style={{ width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", backgroundColor: fade(colors.accent, 0.12) }}>
        <Svg width={40} height={40} viewBox="0 0 24 24">
          <Path d={look.d} stroke={colors.accent} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </View>
    );
  if (look.kind === "when") return <When order={look.order} colors={colors} width={width} />;
  const inMakkah = look.city === "makkah";
  const inMadinah = look.city === "madinah";
  const makkah = inMakkah ? colors.accent : colors.soft;
  const madinah = inMadinah ? colors.accent : colors.soft;
  return (
    <View accessible accessibilityLabel={inMadinah ? "Madinah" : inMakkah ? "Makkah" : "Makkah and Madinah"} style={{ alignItems: "center" }}>
      <Svg width={220} height={74} viewBox="0 0 220 74">
        <Path d="M66 44C88 22 132 22 154 44" stroke={colors.soft} strokeWidth={1.5} strokeDasharray="2 6" strokeLinecap="round" fill="none" opacity={0.6} />
        {/* The Kaaba, with its band. */}
        <Rect x={22} y={30} width={32} height={34} rx={2.5} stroke={makkah} strokeWidth={1.8} fill={inMakkah ? makkah : "none"} fillOpacity={0.16} />
        <Line x1={22} y1={40} x2={54} y2={40} stroke={makkah} strokeWidth={1.8} />
        <Path d="M42 64V51h6v13" stroke={makkah} strokeWidth={1.6} fill="none" />
        {/* The Prophet's mosque: its dome and a minaret. */}
        <Path d="M166 64V46c0-9 7-14 14-18 7 4 14 9 14 18v18z" stroke={madinah} strokeWidth={1.8} strokeLinejoin="round" fill={inMadinah ? madinah : "none"} fillOpacity={0.16} />
        <Line x1={180} y1={28} x2={180} y2={21} stroke={madinah} strokeWidth={1.8} strokeLinecap="round" />
        <Path d="M201 64V30l3-6 3 6v34z" stroke={madinah} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
      </Svg>
      <View style={{ width: 220, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 6 }}>
        <Text variant="label" style={{ width: 64, textAlign: "center", color: makkah }}>
          Makkah
        </Text>
        <Text variant="label" style={{ width: 70, textAlign: "center", color: madinah }}>
          Madinah
        </Text>
      </View>
    </View>
  );
}

/* All 114 surahs as dots, in the order they were revealed by the count the source names, filled up to this one. */
const ROW = 19;
function When({ order, colors, width }: { order: number | null; colors: Colors; width: number }) {
  if (!order)
    return (
      <Svg width={40} height={40} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={9} stroke={colors.accent} strokeWidth={1.4} fill="none" />
        <Path d="M12 7v5.3l3.5 2" stroke={colors.accent} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    );
  const end = order % 100 >= 11 && order % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][order % 10] ?? "th");
  const w = Math.min(width, 250);
  const gap = w / ROW;
  return (
    <View accessible accessibilityLabel={`${order}${end} of 114, counted by order of revelation`} style={{ alignItems: "center", gap: 6 }}>
      <Text style={{ color: colors.accent, fontFamily: FONTS.uiMedium, fontSize: 30, lineHeight: 36 }}>
        {`${order}${end}`}
        <Text variant="label" style={{ color: colors.soft }}>
          {"  of 114 revealed"}
        </Text>
      </Text>
      <Svg width={w} height={gap * 6}>
        {Array.from({ length: 114 }, (_, i) => (
          <Circle key={i} cx={gap * ((i % ROW) + 0.5)} cy={gap * (Math.floor(i / ROW) + 0.5)} r={i + 1 === order ? gap * 0.42 : gap * 0.22} fill={i < order ? colors.accent : colors.soft} opacity={i + 1 === order ? 1 : i < order ? 0.55 : 0.3} />
        ))}
      </Svg>
    </View>
  );
}
