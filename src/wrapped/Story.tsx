import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Arabic } from "@/components/Arabic";
import { Picture } from "@/components/Picture";
import { Switch } from "@/components/Switch";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { count } from "@/lib/usage";
import { Meadow, PageBloom } from "@/onboarding/Hybrid";
import { translationName } from "@/quran/qf";
import { loadVerseTranslations } from "@/quran/remote";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, globalIndex, surahForDisplay } from "@/quran/text";
import { usePrefs } from "@/state/prefs";
import { space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { withAlpha } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

import { BLOOMS, CREAM, CREAM_INK, hourAt, ShareArt, FlowerFireworks, SkyPage, Sunflower, Sunrise, useCountDown, YearDots, type Hour } from "./art";
import { knownFaces, tenCommon } from "./collect";
import { DAYS, has, LAUNCH_DAY, pagesFor, timeWords, type Figures, type PageKey } from "./figures";
import { useWrapped, type FlowerKey } from "./store";

/*
  The first days with Durus (owner, 28 Dec): a year in review in the way of
  Spotify's, for an app that was only out for the last 16 days of it. One day,
  from the dark before Fajr to the first sunrise of 2027, with one garden that
  grows through it and ends full for everyone. What it may say about a person
  is decided in ./figures.
*/

/* Chosen by its name, never dealt out: a flower is not an omen. */
const FLOWER: { key: FlowerKey; name: string; bloom: string; at: [number, number] }[] = [
  { key: "hope", name: "Hope", bloom: "search", at: [39, 53] },
  { key: "patience", name: "Patience", bloom: "read", at: [2, 153] },
  { key: "gratitude", name: "Gratitude", bloom: "progress", at: [2, 152] },
  { key: "peace", name: "Peace", bloom: "learn", at: [13, 28] },
];
const WISHES = ["Reading", "Memorizing", "Arabic words", "Listening", "Just showing up"];

const longDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" });
const list = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`);

type PageProps = { f: Figures; hour: Hour; still: boolean; w: number; h: number };

function Big({ children, hour, size = 34 }: { children: ReactNode; hour: Hour; size?: number }) {
  return <Text style={{ fontFamily: FONTS.uiMedium, fontSize: size, lineHeight: Math.round(size * 1.18), color: hour.ink, textAlign: "center" }}>{children}</Text>;
}
function Line({ children, hour }: { children: ReactNode; hour: Hour }) {
  return <Text style={{ fontSize: 18, lineHeight: 27, color: hour.soft, textAlign: "center" }}>{children}</Text>;
}
/* Comes in after the first thing on the page has been read. */
function Later({ children, ms, still }: { children: ReactNode; ms: number; still: boolean }) {
  return (
    <Animated.View entering={still ? undefined : FadeIn.delay(ms).duration(700)} style={{ alignItems: "center", gap: space(1.5), alignSelf: "stretch" }}>
      {children}
    </Animated.View>
  );
}
function Num({ n, unit, hour }: { n: string; unit: string; hour: Hour }) {
  /* Sized by its length, never by adjustsFontSizeToFit: inside a centred box iPhone shrinks that to nothing (owner, 28 Dec). */
  const size = n.length <= 3 ? 92 : 72;
  return (
    <View accessible accessibilityLabel={`${n} ${unit}`} style={{ alignSelf: "stretch" }}>
      <Text style={{ fontFamily: FONTS.uiMedium, fontSize: size, lineHeight: Math.round(size * 1.1), color: hour.ink, textAlign: "center" }}>
        {n}
      </Text>
      <Big hour={hour} size={26}>
        {unit}
      </Big>
    </View>
  );
}
function Words({ faces, hour }: { faces: string[]; hour: Hour }) {
  return (
    <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "center", columnGap: space(2.25), rowGap: 0 }}>
      {faces.map((x, k) => (
        <Text key={x} selectable={false} style={{ fontFamily: FONTS.quran, fontSize: [30, 24, 34, 26][k % 4], lineHeight: 62, color: k % 3 === 2 ? hour.soft : hour.ink, writingDirection: "rtl" }}>
          {x}
        </Text>
      ))}
    </View>
  );
}

function Open({ hour, still }: PageProps) {
  return (
    <>
      <Line hour={hour}>Your 2026 in Durus</Line>
      <Big hour={hour} size={40}>{"A look back at\nyour first days"}</Big>
      <Later ms={1200} still={still}>
        <Line hour={hour}>What you read, what you learned and the good you did in the app this year, a page at a time. Then something to take into 2027.</Line>
      </Later>
    </>
  );
}

function Days({ hour, still, w, h }: PageProps) {
  const n = useCountDown(still);
  const done = n <= DAYS;
  return (
    <>
      <View accessible accessibilityLabel={`Most apps had 365 days this year. We had ${DAYS}.`} style={{ alignItems: "center", gap: space(1) }}>
        <Line hour={hour}>{done ? "Durus had" : "Most apps had"}</Line>
        <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 84, lineHeight: 90, color: hour.ink, textAlign: "center", fontVariant: ["tabular-nums"] }}>{n}</Text>
        <Line hour={hour}>days of this year</Line>
      </View>
      <YearDots n={n} w={Math.min(w, h < 700 ? 270 : 330)} ink={hour.ink} still={still} />
      <Later ms={3400} still={still}>
        <Line hour={hour}>{`We only launched on ${longDay(LAUNCH_DAY)}. What a way to start.`}</Line>
      </Later>
    </>
  );
}

function Early({ f, hour, still, w }: PageProps) {
  const before = f.first !== null && f.first < LAUNCH_DAY;
  return (
    <>
      <PageBloom pageKey="search" size={Math.min(190, w * 0.5)} still={still} />
      <Big hour={hour}>{before ? "You were here before Durus even launched" : "You were one of the very first"}</Big>
      <Later ms={1100} still={still}>
        <Line hour={hour}>
          {before
            ? "It was not on the App Store yet, and you were already using it. Thank you."
            : f.first
              ? `Here since ${longDay(f.first)}, in the first days Durus was ever out. Thank you for being that early.`
              : "Here in the first days Durus was ever out. Thank you for being that early."}
        </Line>
      </Later>
    </>
  );
}

/* 99:7, for a year with no minutes counted: the least good is never lost. */
const ATOM = globalIndex(99, 7);
function Time({ f, hour, still, w }: PageProps) {
  if (!has.time(f)) {
    return (
      <>
        <PageBloom pageKey="read" size={Math.min(170, w * 0.45)} still={still} />
        <Big hour={hour}>Nothing small is ever lost</Big>
        <Text selectable={false} style={{ fontFamily: FONTS.quran, fontSize: 25, lineHeight: 53, color: hour.ink, textAlign: "center", writingDirection: "rtl" }}>
          {ayahForDisplay(ATOM)}
        </Text>
        <Later ms={900} still={still}>
          <Line hour={hour}>Whoever does a speck of good will see it. One ayah, one minute, one try: all of it counts.</Line>
          <Text variant="label" style={{ color: hour.soft, textAlign: "center" }}>
            Az-Zalzala 99:7
          </Text>
        </Later>
      </>
    );
  }
  const t = timeWords(f.minutes);
  return (
    <>
      <PageBloom pageKey="read" size={Math.min(170, w * 0.45)} still={still} />
      <Num n={t.n} unit={t.unit} hour={hour} />
      <Later ms={900} still={still}>
        <Line hour={hour}>with the Quran: reading, listening and reciting. Every minute counts.</Line>
      </Later>
    </>
  );
}

function Ayahs({ f, hour, still, w }: PageProps) {
  return (
    <>
      <Sunflower pages={f.pages} size={Math.min(270, w * 0.72)} still={still} />
      <Big hour={hour}>{has.ayahs(f) ? `${f.ayahs.toLocaleString("en-US")} ${f.ayahs === 1 ? "ayah" : "ayahs"} read` : "604 pages, all yours to discover"}</Big>
      <Later ms={1300} still={still}>
        <Line hour={hour}>{has.ayahs(f) ? "The seeds are the pages of the Quran. The bright ones are pages you have read from." : "Every seed here is a page of the Quran. Each one you read from lights up."}</Line>
      </Later>
    </>
  );
}

function Surah({ f, hour, still }: PageProps) {
  const x = SURAHS[(f.surah ?? 1) - 1];
  return (
    <>
      <Line hour={hour}>The one you kept coming back to</Line>
      <Arabic style={{ fontSize: 60, lineHeight: 118, color: hour.ink, textAlign: "center" }}>{x.ar}</Arabic>
      <Big hour={hour}>{x.en}</Big>
      <Later ms={900} still={still}>
        <Line hour={hour}>{x.meaning}</Line>
      </Later>
    </>
  );
}

function WordsPage({ f, hour, still }: PageProps) {
  const faces = useMemo(() => knownFaces(12), []);
  return (
    <>
      <Words faces={faces} hour={hour} />
      <Big hour={hour}>{`You know ${f.words.toLocaleString("en-US")} words of the Quran`}</Big>
      <Later ms={1000} still={still}>
        <Line hour={hour}>{`They come up so often that they are ${Math.floor(f.share * 100)}% of all its words.`}</Line>
      </Later>
    </>
  );
}

function Heart({ f, hour, still, w }: PageProps) {
  return (
    <>
      <PageBloom pageKey="progress" size={Math.min(170, w * 0.45)} still={still} />
      <Num n={f.byHeart.toLocaleString("en-US")} unit={f.byHeart === 1 ? "ayah by heart" : "ayahs by heart"} hour={hour} />
      <Later ms={900} still={still}>
        <Line hour={hour}>Said from memory, with nothing in front of you.</Line>
      </Later>
    </>
  );
}

function Good({ f, hour, still, w }: PageProps) {
  return (
    <>
      <PageBloom pageKey="barakah" size={Math.min(170, w * 0.45)} still={still} />
      <Num n={f.good.toLocaleString("en-US")} unit="good deeds" hour={hour} />
      <Later ms={900} still={still}>
        <Line hour={hour}>That is how many times you marked a prayer, adhkar or another good deed on the Barakah page. Which ones stays between you and Allah.</Line>
      </Later>
    </>
  );
}

function Kawthar({ hour, still, h }: PageProps) {
  const x = useMemo(() => surahForDisplay(108), []);
  return (
    <>
      <Line hour={hour}>Let&apos;s read one together</Line>
      <View style={{ gap: space(0.5) }}>
        {[x.basmala, ...x.ayahs].map((a, k) =>
          a ? (
            <Text key={k} selectable={false} style={{ fontFamily: FONTS.quran, fontSize: k === 0 ? 20 : h < 700 ? 26 : 30, lineHeight: k === 0 ? 42 : h < 700 ? 50 : 62, color: hour.ink, textAlign: "center", writingDirection: "rtl" }}>
              {a}
            </Text>
          ) : null,
        )}
      </View>
      <Later ms={1200} still={still}>
        <Big hour={hour} size={26}>That&apos;s a whole surah</Big>
        <Line hour={hour}>Al-Kawthar, the shortest one. Three ayahs, and you have read it from beginning to end.</Line>
      </Later>
    </>
  );
}

function Common({ hour, still }: PageProps) {
  const ten = useMemo(tenCommon, []);
  return (
    <>
      <Words faces={ten.faces} hour={hour} />
      <Big hour={hour}>{ten.percent > 0 ? `These ten words are ${ten.percent}% of the Quran` : "Ten words you will meet again and again"}</Big>
      <Later ms={1000} still={still}>
        <Line hour={hour}>You may know some of them already. Learn the rest, and you will hear them everywhere.</Line>
      </Later>
    </>
  );
}

/* A thing to pick: cream when picked, a soft pane when not. */
function Choice({ label, on, hour, onPress, children }: { label: string; on: boolean; hour: Hour; onPress: () => void; children?: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={{ borderRadius: 24, paddingVertical: space(1.5), paddingHorizontal: space(2.25), alignItems: "center", gap: space(0.75), backgroundColor: on ? CREAM : withAlpha(CREAM, hour.night ? 0.16 : 0.5) }}
    >
      {children}
      <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 17, color: on ? CREAM_INK : hour.ink, textAlign: "center" }}>{label}</Text>
    </Pressable>
  );
}

function FlowerPage({ hour, still, english }: PageProps & { english: Record<string, string> }) {
  const flower = useWrapped((s) => s.flower);
  const translationId = usePrefs((st) => st.translationId) ?? 20;
  const x = FLOWER.find((y) => y.key === flower);
  const key = x ? `${x.at[0]}:${x.at[1]}` : "";
  if (!x) {
    return (
      <>
        <Big hour={hour}>Pick a flower to take into 2027</Big>
        <Line hour={hour}>Each one comes with an ayah.</Line>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1.5) }}>
          {FLOWER.map((y) => (
            <View key={y.key} style={{ width: 138 }}>
              <Choice label={y.name} on={false} hour={hour} onPress={() => useWrapped.setState({ flower: y.key })}>
                <PageBloom pageKey={y.bloom} size={74} still={still} />
              </Choice>
            </View>
          ))}
        </View>
      </>
    );
  }
  return (
    <Animated.View key={x.key} entering={still ? undefined : FadeIn.duration(500)} style={{ alignItems: "center", gap: space(1.5) }}>
      <PageBloom pageKey={x.bloom} size={96} still={still} />
      <Big hour={hour} size={26}>{x.name}</Big>
      <Text selectable={false} style={{ fontFamily: FONTS.quran, fontSize: x.key === "hope" ? 21 : 25, lineHeight: x.key === "hope" ? 45 : 53, color: hour.ink, textAlign: "center", writingDirection: "rtl" }}>
        {ayahForDisplay(globalIndex(x.at[0], x.at[1]))}
      </Text>
      {english[key] ? <Line hour={hour}>{english[key]}</Line> : null}
      <Text variant="label" style={{ color: hour.soft, textAlign: "center" }}>
        {english[key] ? `${SURAHS[x.at[0] - 1].en} ${key}. ${translationName(translationId)}` : `${SURAHS[x.at[0] - 1].en} ${key}`}
      </Text>
      <Pressable accessibilityRole="button" onPress={() => useWrapped.setState({ flower: null })} hitSlop={10}>
        <Text variant="label" style={{ color: hour.ink, textAlign: "center", textDecorationLine: "underline" }}>
          Pick another
        </Text>
      </Pressable>
    </Animated.View>
  );
}

function Wish({ hour }: PageProps) {
  const wishes = useWrapped((s) => s.wishes);
  return (
    <>
      <Big hour={hour}>What would you like more of in 2027?</Big>
      <Line hour={hour}>Pick any. It is only for you.</Line>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1.25) }}>
        {WISHES.map((x) => (
          <Choice key={x} label={x} on={wishes.includes(x)} hour={hour} onPress={() => useWrapped.setState({ wishes: wishes.includes(x) ? wishes.filter((y) => y !== x) : WISHES.filter((y) => y === x || wishes.includes(y)) })} />
        ))}
      </View>
    </>
  );
}

/* What may go on the picture: reading and learning, never prayers or other worship. */
export function shareLines(f: Figures): string[] {
  const t = timeWords(f.minutes);
  return [
    has.time(f) ? `${t.n} ${t.unit} with the Quran` : null,
    has.ayahs(f) ? `${f.ayahs.toLocaleString("en-US")} ${f.ayahs === 1 ? "ayah" : "ayahs"} read` : null,
    has.words(f) ? `${f.words.toLocaleString("en-US")} words of the Quran I know` : null,
    has.heart(f) ? `${f.byHeart.toLocaleString("en-US")} ${f.byHeart === 1 ? "ayah" : "ayahs"} by heart` : null,
  ].filter((x): x is string => x !== null);
}

function End({ f, hour, still, onDone, onRead }: PageProps & { onDone: () => void; onRead: (surah: number, ayah: number) => void }) {
  const wishes = useWrapped((s) => s.wishes);
  const flower = FLOWER.find((y) => y.key === useWrapped.getState().flower);
  const [withNumbers, setWithNumbers] = useState(false);
  const [sharing, setSharing] = useState(false);
  const lines = shareLines(f);
  const shown = withNumbers ? lines : [];
  return (
    <>
      <Big hour={hour} size={36}>{`And that was only the first ${DAYS} days`}</Big>
      <Later ms={900} still={still}>
        <Line hour={hour}>
          {wishes.length > 0
            ? `2027 is our first whole year. ${wishes.includes("Just showing up") && wishes.length === 1 ? "Just show up, however small." : `More ${list(wishes.map((x) => (x === "Arabic words" ? x : x.toLowerCase())))}, in sha Allah.`}`
            : "2027 is our first whole year together. We can't wait to see what it holds, in sha Allah."}
        </Line>
      </Later>
      <Later ms={1600} still={still}>
        <View style={{ flexDirection: "row", gap: space(1.25), justifyContent: "center" }}>
          <Choice label={sharing ? "Making it" : "Share"} on={false} hour={hour} onPress={() => setSharing(true)} />
          <Choice label="Done" on hour={hour} onPress={onDone} />
        </View>
        {lines.length > 0 ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space(1.25) }}>
            <Text variant="label" style={{ color: hour.ink }}>
              Put my reading numbers on the picture
            </Text>
            <Switch accessibilityLabel="Put my reading numbers on the picture" value={withNumbers} onValueChange={setWithNumbers} />
          </View>
        ) : null}
        {flower ? (
          <Pressable accessibilityRole="button" onPress={() => onRead(flower.at[0], flower.at[1])} hitSlop={10}>
            <Text variant="label" style={{ color: hour.ink, textAlign: "center", textDecorationLine: "underline" }}>
              {`Open your ayah, ${flower.at[0]}:${flower.at[1]}, in the reader`}
            </Text>
          </Pressable>
        ) : null}
      </Later>
      {sharing ? (
        <Picture
          width={360}
          height={640}
          ground={CREAM}
          name="durus-first-days"
          art={<ShareArt w={360} h={640} petal={BLOOMS[flower?.bloom ?? "search"].petal} />}
          onDone={(ok) => {
            setSharing(false);
            if (ok) count("wrapped:shared");
          }}
        >
          <ShareWords lines={shown} />
        </Picture>
      ) : null}
    </>
  );
}

export function ShareWords({ lines }: { lines: string[] }) {
  return (
    <View style={{ alignItems: "center", paddingTop: 64, paddingHorizontal: 28, gap: 14 }}>
      <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: 34, lineHeight: 41, color: CREAM_INK, textAlign: "center" }}>
        {"My first days\nwith Durus"}
      </Text>
      {(lines.length > 0 ? lines : ["Here from the very beginning"]).map((x) => (
        <Text key={x} allowFontScaling={false} style={{ fontSize: 18, lineHeight: 25, color: CREAM_INK, textAlign: "center" }}>
          {x}
        </Text>
      ))}
      <Text allowFontScaling={false} style={{ fontSize: 14, lineHeight: 20, color: CREAM_INK, textAlign: "center", paddingTop: 6 }}>
        December 2026
      </Text>
    </View>
  );
}

export function Story({ f, onDone, onRead }: { f: Figures; onDone: () => void; onRead: (surah: number, ayah: number) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const still = useReducedMotion();
  const pages = useMemo(() => pagesFor(f), [f]);
  const n = pages.length;
  const [page, setPage] = useState(0);
  /* The garden never shrinks when going back. */
  const far = useRef(0);
  far.current = Math.max(far.current, page);
  const at = useSharedValue(0);
  useEffect(() => {
    at.value = withTiming(page, { duration: still ? 0 : 1100, easing: Easing.inOut(Easing.cubic) });
  }, [page, still, at]);
  const go = (d: number) => {
    const next = page + d;
    if (next < 0 || next >= n) return;
    haptics.select();
    setPage(next);
  };

  /* The four ayahs' English, asked for once; each page reads well without it. */
  const translationId = usePrefs((st) => st.translationId) ?? 20;
  const [english, setEnglish] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    void loadVerseTranslations(FLOWER.map((x) => x.at.join(":")), translationId).then((c) => alive && setEnglish({ ...c }));
    return () => {
      alive = false;
    };
  }, [translationId]);

  const hour = hourAt(page, n, theme.dark);
  const last = page === n - 1;
  const inner = Math.min(w - space(3) * 2, 460);
  const p: PageProps = { f, hour, still, w: inner, h };
  const body: Record<PageKey, ReactNode> = {
    open: <Open {...p} />,
    days: <Days {...p} />,
    early: <Early {...p} />,
    time: <Time {...p} />,
    ayahs: <Ayahs {...p} />,
    surah: <Surah {...p} />,
    words: has.words(f) ? <WordsPage {...p} /> : <Common {...p} />,
    heart: has.heart(f) ? <Heart {...p} /> : <Kawthar {...p} />,
    good: <Good {...p} />,
    flower: <FlowerPage {...p} english={english} />,
    wish: <Wish {...p} />,
    end: <End {...p} onDone={onDone} onRead={onRead} />,
  };

  return (
    <View style={{ flex: 1, backgroundColor: hour.mid, overflow: "hidden" }} accessibilityViewIsModal>
      {pages.map((k, i) => (Math.abs(i - page) <= 1 ? <SkyPage key={k} hour={hourAt(i, n, theme.dark)} i={i} at={at} w={w} h={h} /> : null))}
      {page === 0 ? <FlowerFireworks w={w} h={h} still={still} /> : null}
      {last ? <Sunrise w={w} h={h} still={still} /> : null}
      <Meadow page={0} short={0.5} still={still} count={Math.ceil(((far.current + 1) / n) * 35)} />

      {/* Tap on for the next page, on the left edge for the one before. */}
      <Pressable accessible={false} style={{ flex: 1 }} onPress={(e) => go(e.nativeEvent.pageX < w * 0.25 ? -1 : 1)}>
        <View style={{ paddingTop: insets.top + space(1), paddingHorizontal: space(2.5), gap: space(1.5) }}>
          <View accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: n, now: page + 1 }} style={{ flexDirection: "row", gap: 4 }}>
            {pages.map((k, i) => (
              <View key={k} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: hour.ink, opacity: i <= page ? 0.9 : 0.28 }} />
            ))}
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 32 }}>
            {page > 0 ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => go(-1)} hitSlop={12}>
                <Mark d="M15 5l-7 7 7 7" color={hour.ink} />
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onDone} hitSlop={12}>
              <Mark d="M6 6l12 12M18 6L6 18" color={hour.ink} />
            </Pressable>
          </View>
        </View>

        <Animated.View key={pages[page]} entering={still ? undefined : FadeIn.delay(250).duration(700)} exiting={still ? undefined : FadeOut.duration(200)} style={{ flex: 1 }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: space(3), paddingVertical: space(1.5) }}
          >
            <Pressable accessible={false} onPress={(e) => go(e.nativeEvent.pageX < w * 0.25 ? -1 : 1)} style={{ width: inner, flexGrow: 1, alignItems: "center", justifyContent: "center", gap: space(2) }}>
              {body[pages[page]]}
            </Pressable>
          </ScrollView>
        </Animated.View>

        {/* Room for the garden, with the way on standing in it. */}
        <View style={{ height: Math.round(h * 0.15) + insets.bottom, justifyContent: "flex-end", alignItems: "center", paddingBottom: insets.bottom + space(1.5) }}>
          {last ? null : (
            <Pressable accessibilityRole="button" accessibilityLabel={page === 0 ? "Start" : "Next"} onPress={() => go(1)} hitSlop={8} style={{ borderRadius: 24, height: 48, paddingHorizontal: space(4), justifyContent: "center", backgroundColor: CREAM }}>
              <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 16, color: CREAM_INK }}>{page === 0 ? "Start" : "Next"}</Text>
            </Pressable>
          )}
        </View>
      </Pressable>
    </View>
  );
}

function Mark({ d, color }: { d: string; color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d={d} stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
