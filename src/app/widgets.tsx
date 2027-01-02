import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Breath } from "@/components/Breath";
import { Segmented } from "@/components/Field";
import { FitScroll } from "@/components/FitScroll";
import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { usePrayer } from "@/state/prayer";
import { MARGIN, space } from "@/theme/layout";
import { WIDGET_ACCENTS, WIDGET_LOOKS, WIDGET_PAINTS, WIDGET_SKIES, withAlpha, type WidgetSky } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";
import { pickHadith } from "@/widgets/hadith";
import { LOOK_NAMES } from "@/widgets/LookPicker";
import { LookSwatch, MockAyah, MockHadith, MockLock, MockMap, MockMedium, MockSky, MockSmall, mockDressed, mockMoment, mockSky } from "@/widgets/Mock";
import type { AyahWidgetProps, MapWidgetProps } from "@/widgets/layouts";
import { BLENDS, CUSTOM, LETTERS, MOTIFS, SLOTS, chosenSky, customSky, designFor, type Slot, type WidgetStyle } from "@/widgets/style";
import { ayahTimeline, mapTimeline } from "@/widgets/quran";
import { extraWidgetsAvailable, hadithWidgetAvailable } from "@/widgets/sync";

/*
  The widget studio (owner, 19 Dec: "a build our own widget place in the
  app"). Everything about how the widgets look is here and nowhere else.

  One screen that never scrolls (owner: "I don't want to scroll down so far
  deep"): where the widget goes at the top, the widget as it will look under it, and
  the choices below in pages swiped sideways (Colors, Effects, Show,
  Letters). Each kind of widget keeps a design of its own; the Lock Screen
  has its own page, where iOS sets the colours. Every choice is kept at once
  and reaches the real widgets in a few seconds (src/widgets/sync.ts).
*/

type Tab = Slot | "lock";

/* The pages of choices are this tall, whatever is on them, so nothing jumps as they are swiped; the widget above takes the rest. */
const PAGER_H = 300;
type Page = "colors" | "effects" | "show" | "letters" | "card" | "circle" | "line";

const PAGE_NAMES: Record<Page, string> = { colors: "Colors", effects: "Effects", show: "Show", letters: "Letters", card: "Card", circle: "Circle", line: "Line" };

/* A choice that is on or off, as a pill: filled when on. */
function Chip({ label, on, onPress, wide = false }: { label: string; on: boolean; onPress: () => void; wide?: boolean }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={{
        flexBasis: wide ? "100%" : "47%",
        flexGrow: 1,
        minHeight: 42,
        paddingHorizontal: 10,
        borderRadius: 21,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
        borderColor: on ? theme.colors.lapis : theme.colors.rule,
        backgroundColor: on ? theme.colors.lapis : withAlpha(theme.colors.paper, 0.6),
      }}
    >
      <Text variant="label" color={on ? "paper" : "ink"} numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ textAlign: "center" }}>
        {label}
      </Text>
    </Pressable>
  );
}

function Label({ children }: { children: string }) {
  return (
    <Text variant="eyebrow" color="inkSoft" style={{ textAlign: "center" }}>
      {children}
    </Text>
  );
}

function Ring({ on, size, children, label, onPress }: { on: boolean; size: number; children: ReactNode; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      hitSlop={3}
      onPress={onPress}
      style={{ padding: 2, borderRadius: size, borderWidth: 2, borderColor: on ? theme.colors.lapis : "transparent" }}
    >
      {children}
    </Pressable>
  );
}

export default function WidgetStudio() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sharedLook = usePrayer((s) => s.widgetLook ?? null);
  const sharedStyle = usePrayer((s) => s.widgetStyle ?? null);
  const designs = usePrayer((s) => s.widgetDesigns ?? null);
  const [tab, setTab] = useState<Tab>("wide");
  const [at, setAt] = useState(0);
  const pager = useRef<ScrollView>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  /* What the ayah and map widgets hold today: the very entries sent to them. */
  const extras = extraWidgetsAvailable();
  const [ayah, setAyah] = useState<AyahWidgetProps | null>(null);
  useEffect(() => {
    if (!extras) return;
    let on = true;
    ayahTimeline(Date.now())
      .then((e) => on && setAyah(e[0].props as AyahWidgetProps))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [extras]);
  const map = useMemo(() => (tab === "map" ? (mapTimeline(Date.now())[0].props as MapWidgetProps) : null), [tab]);

  const slot: Slot = tab === "lock" ? "wide" : tab;
  const { look, style } = designFor(slot, designs, sharedLook, sharedStyle);
  const [paintMode, setPaintMode] = useState<"ready" | "own">(look === CUSTOM ? "own" : "ready");

  /* A choice is kept as this kind of widget's own design; the others stay as they are. */
  const keep = (nextLook: string | null, nextStyle: WidgetStyle | null) => {
    haptics.select();
    const st = usePrayer.getState();
    st.setWidgetDesigns({ ...(st.widgetDesigns ?? {}), [slot]: { look: nextLook, style: nextStyle } });
  };
  const set = (patch: Partial<WidgetStyle>) => keep(look, { ...(style ?? {}), ...patch });
  const flip = (key: keyof WidgetStyle) => set({ [key]: !(style && style[key]) } as Partial<WidgetStyle>);
  const paint = (patch: Partial<WidgetStyle>) => keep(CUSTOM, { ...(style ?? {}), ...patch });
  const useOnAll = () => {
    haptics.select();
    const st = usePrayer.getState();
    /* The Lock Screen's line is part of the shared design and stays. */
    st.setWidgetStyle({ ...(style ?? {}), lockTop: st.widgetStyle?.lockTop });
    st.setWidgetLook(look);
    st.setWidgetDesigns(null);
  };
  const startOver = () => {
    haptics.select();
    const st = usePrayer.getState();
    const rest = { ...(st.widgetDesigns ?? {}) };
    const had = !!rest[slot];
    delete rest[slot];
    st.setWidgetDesigns(Object.keys(rest).length ? rest : null);
    if (!had) {
      st.setWidgetLook(null);
      st.setWidgetStyle(st.widgetStyle?.lockTop ? { lockTop: st.widgetStyle.lockTop } : null);
    }
  };
  /* The Lock Screen choices live in the shared design. */
  const setLock = (patch: Partial<WidgetStyle>) => {
    haptics.select();
    const st = usePrayer.getState();
    st.setWidgetStyle({ ...(st.widgetStyle ?? {}), ...patch });
  };

  const pages: Page[] = tab === "lock" ? ["card", "circle", "line"] : tab === "map" ? ["colors", "effects"] : tab === "sky" || tab === "ayah" ? ["colors", "effects", "show"] : ["colors", "effects", "show", "letters"];
  const pickTab = (t: Tab) => {
    haptics.select();
    setTab(t);
    setAt(0);
    pager.current?.scrollTo({ x: 0, animated: false });
    const d = designFor(t === "lock" ? "wide" : t, usePrayer.getState().widgetDesigns ?? null, usePrayer.getState().widgetLook ?? null, usePrayer.getState().widgetStyle ?? null);
    setPaintMode(d.look === CUSTOM ? "own" : "ready");
  };
  const goPage = (i: number) => {
    haptics.select();
    setAt(i);
    pager.current?.scrollTo({ x: i * width, animated: true });
  };

  const raw = mockMoment(now);
  const m = mockDressed(raw, style);
  const sky = mockSky(m, look, style);
  const w = Math.min(width - MARGIN * 2, 340);
  const h = w * 0.47;
  const own = look === CUSTOM;
  /* These rest on Paper: only the prayer widgets follow the sky of the hour. */
  const still = tab === "hadith" || tab === "ayah" || tab === "map";
  const mine = customSky(style);
  const hadith = pickHadith(new Date(now));
  const marks = [1, 1, 0, 0, 0];
  /* Sorted by where a widget goes (owner, 2 Jan: "why does sky have its own tab ... Hadith and Quran same tab"). */
  const verses: Tab[] = [...(extras ? (["ayah"] as const) : []), ...(hadithWidgetAvailable() ? (["hadith"] as const) : []), ...(extras ? (["map"] as const) : [])];
  const groups: { label: string; slots: Tab[] }[] = [
    { label: "Wide", slots: ["wide"] },
    { label: "Small", slots: ["small", "sky"] },
    ...(verses.length ? [{ label: "Quran & Hadith", slots: verses }] : []),
    { label: "Lock Screen", slots: ["lock"] },
  ];
  const group = groups.find((g) => g.slots.includes(tab)) ?? groups[0];
  const hour = new Date(now).getHours();
  const nowSky = WIDGET_SKIES[hour < 5 ? 0 : hour < 12 ? 1 : hour < 15 ? 2 : hour < 17 ? 3 : hour < 19 ? 4 : 5];
  const sw = Math.min(34, (width - MARGIN * 2 - 8 * 7) / 8 - 6);

  const page = (p: Page) => {
    if (p === "card") {
      return (
        <View style={{ gap: space(1.25) }}>
          <Label>Top line</Label>
          <Segmented
            fill
            value={sharedStyle?.lockTop ?? "hijri"}
            options={[
              { value: "hijri", label: "Hijri" },
              { value: "city", label: "City" },
              { value: "both", label: "Both" },
              { value: "none", label: "None" },
            ]}
            onChange={(v) => setLock({ lockTop: v })}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Chip label="Countdown" on={!sharedStyle?.lockNoCount} onPress={() => setLock({ lockNoCount: !sharedStyle?.lockNoCount })} />
            <Chip label="Arabic name" on={!!sharedStyle?.lockArabic} onPress={() => setLock({ lockArabic: !sharedStyle?.lockArabic })} />
          </View>
          <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
            iOS colors Lock Screen widgets to match your wallpaper.
          </Text>
        </View>
      );
    }
    if (p === "circle") {
      return (
        <View style={{ gap: space(1.25) }}>
          <Label>The small circle shows</Label>
          <Segmented
            fill
            value={sharedStyle?.lockCircle ?? "time"}
            options={[
              { value: "time", label: "Time" },
              { value: "count", label: "Countdown" },
              { value: "symbol", label: "Symbol" },
            ]}
            onChange={(v) => setLock({ lockCircle: v })}
          />
        </View>
      );
    }
    if (p === "line") {
      return (
        <View style={{ gap: space(1.25) }}>
          <Label>The line above the clock</Label>
          <Segmented
            fill
            value={sharedStyle?.lockInline ?? "time"}
            options={[
              { value: "time", label: "Prayer" },
              { value: "hijri", label: "With Hijri" },
              { value: "city", label: "With city" },
            ]}
            onChange={(v) => setLock({ lockInline: v })}
          />
        </View>
      );
    }
    if (p === "colors") {
      return (
        <View style={{ gap: space(1.5) }}>
          <Segmented
            fill
            value={paintMode}
            options={[
              { value: "ready", label: "Ready made" },
              { value: "own", label: "Your own" },
            ]}
            onChange={(v) => {
              haptics.select();
              setPaintMode(v);
            }}
          />
          {paintMode === "ready" ? (
            <View style={{ gap: space(1) }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
                {LOOK_NAMES.filter((l) => !still || l.key !== null).map((l) => {
                  const s: WidgetSky = l.key ? WIDGET_LOOKS[l.key] : nowSky;
                  return (
                    <Ring key={l.label} label={l.label} size={sw} on={!own && (look ?? null) === l.key} onPress={() => keep(l.key, style)}>
                      <LookSwatch sky={s} size={sw} />
                    </Ring>
                  );
                })}
              </View>
              <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                {own ? "Your own colors" : (LOOK_NAMES.find((l) => l.key === look)?.label ?? (still ? "Paper" : "Sky of the hour"))}
                {!own && !look && !still ? ": changes with each prayer" : ""}
              </Text>
            </View>
          ) : (
            <View style={{ gap: space(1.25) }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
                {Object.keys(WIDGET_PAINTS).map((k) => (
                  <Ring key={k} label={`${WIDGET_PAINTS[k].label} background`} size={sw} on={own && (style?.paint ?? "lapis") === k} onPress={() => paint({ paint: k })}>
                    <LookSwatch sky={customSky({ ...(style ?? {}), paint: k })} size={sw} />
                  </Ring>
                ))}
              </View>
              {/* The accents share the row's whole width between them. */}
              <View style={{ flexDirection: "row", gap: 6 }}>
                {Object.keys(WIDGET_ACCENTS).map((k) => {
                  const a = WIDGET_ACCENTS[k];
                  const on = own && (style?.accent ?? "gold") === k;
                  return (
                    <Pressable
                      key={k}
                      accessibilityRole="radio"
                      accessibilityLabel={`${a ? a.label : "Plain"} accent`}
                      accessibilityState={{ selected: on }}
                      onPress={() => paint({ accent: k })}
                      style={{ flex: 1, minHeight: 38, alignItems: "center", justifyContent: "center", borderRadius: 19, borderWidth: 2, borderColor: on ? theme.colors.lapis : "transparent", backgroundColor: mine.top }}
                    >
                      <Text variant="label" maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ color: customSky({ ...(style ?? {}), accent: k }).glow, textAlign: "center" }}>
                        {a ? a.label : "Plain"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      );
    }
    if (p === "effects") {
      return (
        <View style={{ gap: space(1.25) }}>
          <Label>Background</Label>
          <Segmented fill value={style?.blend ?? "fade"} options={BLENDS} onChange={(v) => set({ blend: v })} />
          {tab === "map" ? null : <Label>A mark behind the text</Label>}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(tab === "map" ? [] : MOTIFS).filter((x) => !still || x.value !== "hour").map((x) => (
              <Pressable
                key={x.value}
                accessibilityRole="radio"
                accessibilityLabel={`${x.label} mark`}
                accessibilityState={{ selected: (style?.motif ?? "none") === x.value }}
                onPress={() => set({ motif: x.value })}
                style={{
                  flexBasis: "22%",
                  flexGrow: 1,
                  minHeight: 38,
                  borderRadius: 19,
                  borderWidth: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  borderColor: (style?.motif ?? "none") === x.value ? theme.colors.lapis : theme.colors.rule,
                  backgroundColor: (style?.motif ?? "none") === x.value ? theme.colors.lapisWash : "transparent",
                }}
              >
                <Text variant="label" color={(style?.motif ?? "none") === x.value ? "lapis" : "ink"} numberOfLines={1} style={{ textAlign: "center" }}>
                  {x.label}
                </Text>
              </Pressable>
            ))}
          </View>
          {tab !== "map" && style?.motif && style.motif !== "none" ? (
            <Segmented
              fill
              value={style.strong ? "strong" : "faint"}
              options={[
                { value: "faint", label: "Faint" },
                { value: "strong", label: "Stronger" },
              ]}
              onChange={(v) => set({ strong: v === "strong" })}
            />
          ) : null}
        </View>
      );
    }
    if (p === "show") {
      const chips: { label: string; key: keyof WidgetStyle; on: boolean }[] =
        tab === "sky"
          ? [
              { label: "Hour symbol", key: "hideIcon", on: !style?.hideIcon },
              { label: "Name and time", key: "hideSub", on: !style?.hideSub },
              { label: "Countdown", key: "hideCount", on: !style?.hideCount },
            ]
          : tab === "ayah"
            ? [{ label: "Translation", key: "hideEnglish", on: !style?.hideEnglish }]
          : tab === "hadith"
            ? [
                { label: "Heading", key: "hideTitle", on: !style?.hideTitle },
                { label: "Source", key: "hideSource", on: !style?.hideSource },
              ]
            : [
                ...(tab === "wide"
                  ? [
                      { label: "Prayer times", key: "hideList" as const, on: !style?.hideList },
                      { label: "Next prayer", key: "hideNext" as const, on: !style?.hideNext || !!style?.hideList },
                    ]
                  : []),
                { label: "Countdown", key: "hideCount", on: !style?.hideCount },
                { label: "Prayer dots", key: "hideDots", on: !style?.hideDots },
                { label: "Your city", key: "hidePlace", on: !style?.hidePlace },
                { label: "Hour symbol", key: "hideIcon", on: !style?.hideIcon },
                { label: "Hijri date", key: "hijri", on: !!style?.hijri },
                { label: "Arabic names", key: "arabic", on: !!style?.arabic },
              ];
      return (
        <View style={{ gap: space(1.25) }}>
          <Label>Tap to show or hide</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {chips.map((c) => (
              <Chip
                key={c.label}
                label={c.label}
                on={c.on}
                onPress={() => {
                  /* The wide widget always keeps one of the two: hiding one shows the other. */
                  if (c.key === "hideList" && c.on) set({ hideList: true, hideNext: false });
                  else if (c.key === "hideNext" && c.on) set({ hideNext: true, hideList: false });
                  else flip(c.key);
                }}
              />
            ))}
          </View>
          {tab === "ayah" ? (
            <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
              The translation shows on days when it fits beside the whole ayah.
            </Text>
          ) : null}
        </View>
      );
    }
    return (
      <View style={{ gap: space(1.25) }}>
        <Label>Letters</Label>
        <Segmented fill value={style?.font ?? (tab === "hadith" ? "serif" : "rounded")} options={LETTERS} onChange={(v) => set({ font: v })} />
        {tab !== "hadith" ? (
          <>
            <Label>Size of the name</Label>
            <Segmented
              fill
              value={style?.big ? "big" : "regular"}
              options={[
                { value: "regular", label: "Regular" },
                { value: "big", label: "Larger" },
              ]}
              onChange={(v) => set({ big: v === "big" })}
            />
          </>
        ) : null}
        {tab === "small" ? (
          <>
            <Label>Position</Label>
            <Segmented
              fill
              value={style?.left ? "left" : "center"}
              options={[
                { value: "center", label: "Centered" },
                { value: "left", label: "Left" },
              ]}
              onChange={(v) => set({ left: v === "left" })}
            />
          </>
        ) : null}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.paper }}>
      <Breath calm />
      <View style={{ height: insets.top + 52, paddingTop: insets.top + 6, paddingHorizontal: MARGIN, flexDirection: "row", alignItems: "flex-start" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace("/barakah" as never))}>
          <Glass interactive style={{ height: 40, borderRadius: 20, paddingLeft: 10, paddingRight: 16, flexDirection: "row", alignItems: "center", gap: 4, overflow: "hidden" }}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path d="M15 5l-7 7 7 7" stroke={theme.colors.lapis} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <Text color="lapis">Back</Text>
          </Glass>
        </Pressable>
        <View pointerEvents="none" style={{ position: "absolute", top: insets.top + 6, left: 0, right: 0, height: 40, alignItems: "center", justifyContent: "center" }}>
          <Text accessibilityRole="header" numberOfLines={1} style={{ fontFamily: FONTS.uiMedium, fontSize: 17, lineHeight: 22 }}>
            Widget studio
          </Text>
        </View>
      </View>

      {/* Which widget: on glass, the chosen one filled, so the bar reads over any background (owner: "the top is hard to see"). */}
      <View style={{ paddingHorizontal: MARGIN }}>
        <View style={{ flexDirection: "row", borderRadius: 22, padding: 4, gap: 4, borderWidth: 1, borderColor: theme.colors.rule, backgroundColor: withAlpha(theme.colors.paper, 0.75) }}>
          {groups.map((g) => {
            const on = g.slots.includes(tab);
            return (
              <Pressable
                key={g.label}
                accessibilityRole="tab"
                accessibilityLabel={g.label}
                accessibilityState={{ selected: on }}
                onPress={() => (on ? undefined : pickTab(g.slots[0]))}
                style={{ flexGrow: 1, paddingHorizontal: 6, minHeight: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: on ? theme.colors.lapis : "transparent" }}
              >
                <Text color={on ? "paper" : "ink"} numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ textAlign: "center", fontFamily: FONTS.uiMedium, fontSize: 14, lineHeight: 18 }}>
                  {g.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {group.slots.length > 1 && !group.slots.includes("small") ? (
          <View style={{ marginTop: space(1.25), borderRadius: 14, backgroundColor: withAlpha(theme.colors.paper, 0.85) }}>
            <Segmented fill value={tab} options={group.slots.map((x) => ({ value: x, label: SLOTS.find((y) => y.value === x)?.label ?? "" }))} onChange={pickTab} />
          </View>
        ) : null}
      </View>

      {/* The widget as designed. */}
      {/* The widget takes the room left over, centred in it; the choices below are only as tall as they need. */}
      <View style={{ flex: 1, minHeight: h + (group.slots.includes("small") ? 46 : 24), alignItems: "center", justifyContent: "center" }} testID="studio-preview">
        {tab === "wide" ? <MockMedium m={m} sky={sky} now={now} w={w} marks={marks} style={style} /> : null}
        {group.slots.includes("small") ? (
          <View style={{ flexDirection: "row", gap: 8 }}>
            {(["small", "sky"] as const).map((x) => {
              const on = x === tab;
              const d = designFor(x, designs, sharedLook, sharedStyle);
              const side = Math.min(h, (w - 8) / 2) - 10;
              const name = x === "small" ? "Prayer times" : "Prayer sky";
              return (
                <Pressable key={x} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ selected: on }} onPress={() => (on ? undefined : pickTab(x))} style={{ alignItems: "center", gap: 6 }}>
                  <View style={{ padding: 3, borderRadius: 24, borderWidth: 2, borderColor: on ? theme.colors.lapis : "transparent" }}>
                    {x === "small" ? (
                      <MockSmall m={mockDressed(raw, d.style)} sky={mockSky(raw, d.look, d.style)} now={now} w={side} marks={marks} style={d.style} />
                    ) : (
                      <MockSky m={raw} sky={mockSky(raw, d.look, d.style)} now={now} w={side} style={d.style} />
                    )}
                  </View>
                  <Text variant="label" color={on ? "ink" : "inkSoft"} style={{ textAlign: "center" }}>
                    {name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {tab === "hadith" ? <MockHadith text={hadith.text} source={hadith.source} sky={chosenSky(look, style) ?? WIDGET_LOOKS.paper} w={w} h={h} style={style} /> : null}
        {tab === "ayah" && ayah ? <MockAyah ayah={ayah} sky={chosenSky(look, style) ?? WIDGET_LOOKS.paper} w={w} h={h} style={style} /> : null}
        {tab === "map" && map ? <MockMap map={map} sky={chosenSky(look, style) ?? WIDGET_LOOKS.paper} w={w} h={h} style={style} /> : null}
        {tab === "lock" ? <MockLock m={raw} now={now} w={w} h={h + 20} style={sharedStyle} /> : null}
      </View>

      {/* The pages of choices, swiped sideways, named above. */}
      <View style={{ flexDirection: "row", justifyContent: "center", gap: space(2.5), paddingBottom: space(1) }}>
        {pages.map((p, i) => (
          <Pressable key={p} accessibilityRole="tab" accessibilityLabel={`${PAGE_NAMES[p]} page`} accessibilityState={{ selected: i === at }} hitSlop={8} onPress={() => goPage(i)} style={{ alignItems: "center", gap: 4 }}>
            <Text color={i === at ? "ink" : "inkSoft"} style={{ fontFamily: i === at ? FONTS.uiMedium : FONTS.uiRegular, textAlign: "center" }}>
              {PAGE_NAMES[p]}
            </Text>
            <View style={{ height: 3, width: 18, borderRadius: 2, backgroundColor: i === at ? theme.colors.lapis : "transparent" }} />
          </Pressable>
        ))}
      </View>

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ height: PAGER_H, flexGrow: 0 }}
        onMomentumScrollEnd={(e) => setAt(Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width)))}
      >
        {pages.map((p) => (
          <View key={`${tab}-${p}`} style={{ width, paddingHorizontal: MARGIN }}>
            <View style={{ flex: 1, borderRadius: 26, borderWidth: 1, borderColor: theme.colors.rule, backgroundColor: withAlpha(theme.colors.paper, 0.72), overflow: "hidden" }}>
              {/* Scrolls only on a phone too short for the page (FitScroll). */}
              <FitScroll contentContainerStyle={{ padding: space(2) }}>{page(p)}</FitScroll>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={{ flexDirection: "row", justifyContent: "center", gap: space(3), paddingTop: space(0.5), paddingBottom: insets.bottom + space(0.5) }}>
        {tab === "lock" ? (
          <Text variant="label" color="inkSoft" style={{ textAlign: "center", minHeight: 44, textAlignVertical: "center", paddingTop: 13 }}>
            Saved as you go.
          </Text>
        ) : (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="Use this design on every widget" onPress={useOnAll} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
                Use on every widget
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Start over" onPress={startOver} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                Start over
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}
