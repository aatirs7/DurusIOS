import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, ScrollView, Switch, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Breath } from "@/components/Breath";
import { Segmented } from "@/components/Field";
import { Glass } from "@/components/Glass";
import { Group, GroupGlass } from "@/components/Group";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { usePrayer } from "@/state/prayer";
import { MARGIN, space } from "@/theme/layout";
import { WIDGET_ACCENTS, WIDGET_LOOKS, WIDGET_PAINTS } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";
import { pickHadith } from "@/widgets/hadith";
import { LookPicker } from "@/widgets/LookPicker";
import { LookSwatch, MockHadith, MockLock, MockMedium, MockSky, MockSmall, mockDressed, mockMoment, mockSky } from "@/widgets/Mock";
import { BLENDS, CUSTOM, MOTIFS, SLOTS, chosenSky, customSky, designFor, type Slot, type WidgetStyle } from "@/widgets/style";
import { hadithWidgetAvailable } from "@/widgets/sync";

/*
  The widget studio (owner, 19 Dec: "a build our own widget place in the
  app ... colors, effects, stuff they can put"). Everything about how the
  widgets look is here and nowhere else.

  The bar at the top chooses which widget is being designed: each kind has
  a design of its own (owner: "can't you change it per widget"), and the
  Lock Screen has its own page, where iOS sets the colours and only what is
  shown can be chosen. The widget is pictured as it will look and stays put
  while the choices scroll under it. Every choice is kept at once and
  reaches the real widgets in a few seconds (src/widgets/sync.ts).
*/

type Tab = Slot | "lock";

function Swatches({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1), paddingTop: space(0.5) }}>{children}</View>;
}

function Part({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ paddingVertical: space(1.75), paddingHorizontal: space(2), gap: space(1), alignItems: "center" }}>
      <Text style={{ textAlign: "center" }}>{title}</Text>
      {hint ? (
        <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
          {hint}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: space(1.25), paddingHorizontal: space(2) }}>
      <Text>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: theme.colors.lapis, false: theme.colors.rule }} />
    </View>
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
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const slot: Slot = tab === "lock" ? "wide" : tab;
  const { look, style } = designFor(slot, designs, sharedLook, sharedStyle);
  const hasOwn = !!(designs && designs[slot]);

  /* A choice is kept as this kind of widget's own design; the others stay as they are. */
  const keep = (nextLook: string | null, nextStyle: WidgetStyle | null) => {
    haptics.select();
    const st = usePrayer.getState();
    st.setWidgetDesigns({ ...(st.widgetDesigns ?? {}), [slot]: { look: nextLook, style: nextStyle } });
  };
  const set = (patch: Partial<WidgetStyle>) => keep(look, { ...(style ?? {}), ...patch });
  /* Painting by hand: the background or accent tapped becomes this widget's own colours. */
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
    delete rest[slot];
    st.setWidgetDesigns(Object.keys(rest).length ? rest : null);
    if (!hasOwn) {
      st.setWidgetLook(null);
      st.setWidgetStyle(st.widgetStyle?.lockTop ? { lockTop: st.widgetStyle.lockTop } : null);
    }
  };
  const setLockTop = (v: "hijri" | "city") => {
    haptics.select();
    const st = usePrayer.getState();
    st.setWidgetStyle({ ...(st.widgetStyle ?? {}), lockTop: v });
  };

  const raw = mockMoment(now);
  const m = mockDressed(raw, style);
  const sky = mockSky(m, look, style);
  const w = Math.min(width - MARGIN * 2, 340);
  const h = w * 0.47;
  const own = look === CUSTOM;
  const mine = customSky(style);
  const hadith = pickHadith(new Date(now));
  const marks = [1, 1, 0, 0, 0];
  const tabs: { value: Tab; label: string }[] = [
    ...SLOTS.filter((x) => x.value !== "hadith" || hadithWidgetAvailable()).map((x) => ({ value: x.value as Tab, label: x.label })),
    { value: "lock", label: "Lock Screen" },
  ];
  const name = tab === "lock" ? "Lock Screen widgets" : (SLOTS.find((x) => x.value === slot)?.name ?? "");
  const lockCity = sharedStyle?.lockTop === "city";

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

      {/* Which widget, then that widget as designed. Both stay put while the choices scroll. */}
      <View style={{ alignItems: "center", paddingTop: space(0.5), paddingBottom: space(1.5), gap: space(1.25), paddingHorizontal: MARGIN }}>
        <Segmented fill value={tab} options={tabs} onChange={setTab} />
        <View style={{ height: h + 28, justifyContent: "center" }} testID="studio-preview">
          {tab === "wide" ? <MockMedium m={m} sky={sky} now={now} w={w} marks={marks} style={style} /> : null}
          {tab === "small" ? <MockSmall m={m} sky={sky} now={now} w={h} marks={marks} style={style} /> : null}
          {tab === "sky" ? <MockSky m={raw} sky={sky} now={now} w={h} style={style} /> : null}
          {tab === "hadith" ? <MockHadith text={hadith.text} source={hadith.source} sky={chosenSky(look, style) ?? WIDGET_LOOKS.paper} w={w} h={h} style={style} /> : null}
          {tab === "lock" ? <MockLock m={raw} now={now} w={w} h={h + 20} city={lockCity} /> : null}
        </View>
        <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
          {tab === "lock" ? name : `${name}${hasOwn ? ", its own design" : ""}`}
        </Text>
      </View>

      <GroupGlass.Provider value>
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: MARGIN, paddingBottom: insets.bottom + space(4), gap: space(3) }}>
          {tab === "lock" ? (
            <Group title="Lock Screen" footer="iOS colors Lock Screen widgets itself, to match your wallpaper, so only what they show can be chosen here.">
              <Part title="First line of the card">
                <Segmented
                  fill
                  value={lockCity ? "city" : "hijri"}
                  options={[
                    { value: "hijri", label: "Hijri date" },
                    { value: "city", label: "Your city" },
                  ]}
                  onChange={setLockTop}
                />
              </Part>
            </Group>
          ) : (
            <>
              <Group title="Colors">
                <Part title="Ready made" hint={tab === "hadith" ? undefined : "Sky of the hour changes with each prayer."}>
                  <LookPicker value={look} onPick={(k) => keep(k, style)} />
                </Part>
                <Part title="Paint your own" hint="A background, then an accent.">
                  <Swatches>
                    {Object.keys(WIDGET_PAINTS).map((k) => {
                      const p = WIDGET_PAINTS[k];
                      const on = own && (style?.paint ?? "lapis") === k;
                      return (
                        <Pressable
                          key={k}
                          accessibilityRole="radio"
                          accessibilityLabel={`${p.label} background`}
                          accessibilityState={{ selected: on }}
                          hitSlop={4}
                          onPress={() => paint({ paint: k })}
                          style={{ padding: 3, borderRadius: 40, borderWidth: 2, borderColor: on ? theme.colors.lapis : "transparent" }}
                        >
                          <LookSwatch sky={customSky({ ...(style ?? {}), paint: k })} size={36} />
                        </Pressable>
                      );
                    })}
                  </Swatches>
                  {/* The accents share the row's whole width between them. */}
                  <View style={{ flexDirection: "row", alignSelf: "stretch", gap: 6, paddingTop: space(0.5) }}>
                    {Object.keys(WIDGET_ACCENTS).map((k) => {
                      const a = WIDGET_ACCENTS[k];
                      const on = own && (style?.accent ?? "gold") === k;
                      const shown = customSky({ ...(style ?? {}), accent: k });
                      return (
                        <Pressable
                          key={k}
                          accessibilityRole="radio"
                          accessibilityLabel={`${a ? a.label : "Plain"} accent`}
                          accessibilityState={{ selected: on }}
                          onPress={() => paint({ accent: k })}
                          style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 20, borderWidth: 2, borderColor: on ? theme.colors.lapis : theme.colors.rule, backgroundColor: mine.top }}
                        >
                          <Text variant="label" maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ color: shown.glow, textAlign: "center" }}>
                            {a ? a.label : "Plain"}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </Part>
              </Group>

              <Group title="Effects">
                <Part title="Background">
                  <Segmented fill value={style?.blend ?? "fade"} options={BLENDS} onChange={(v) => set({ blend: v })} />
                </Part>
                <Part title="A mark behind the text">
                  <Segmented fill value={style?.motif ?? "none"} options={MOTIFS.map((x) => ({ value: x.value, label: x.label }))} onChange={(v) => set({ motif: v })} />
                </Part>
              </Group>

              {tab === "wide" || tab === "small" ? (
                <Group title="What it shows">
                  <Toggle label="Your city" value={!style?.hidePlace} onChange={(v) => set({ hidePlace: !v })} />
                  <Toggle label="Prayer dots" value={!style?.hideDots} onChange={(v) => set({ hideDots: !v })} />
                  <Toggle label="Prayer names in Arabic" value={style?.arabic === true} onChange={(v) => set({ arabic: v })} />
                </Group>
              ) : null}

              <View style={{ gap: space(0.5) }}>
                <Pressable accessibilityRole="button" accessibilityLabel="Use this design on every widget" onPress={useOnAll} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                  <Text color="lapis" style={{ textAlign: "center" }}>
                    Use this design on every widget
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Start over" onPress={startOver} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                  <Text color="inkSoft" style={{ textAlign: "center" }}>
                    Start over
                  </Text>
                </Pressable>
              </View>
            </>
          )}
          <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
            Saved as you go. Changes reach your widgets in a few seconds.
          </Text>
        </ScrollView>
      </GroupGlass.Provider>
    </View>
  );
}
