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
import { LookSwatch, MockHadith, MockMedium, MockSky, MockSmall, mockDressed, mockMoment, mockSky } from "@/widgets/Mock";
import { BLENDS, CUSTOM, MOTIFS, chosenSky, customSky, type WidgetStyle } from "@/widgets/style";
import { hadithWidgetAvailable } from "@/widgets/sync";

/*
  The widget studio (owner, 19 Dec: "a build our own widget place in the
  app ... colors, effects, stuff they can put"). The widget is shown at the
  top as it will look, and stays there while the choices scroll under it.
  Every choice is kept in the prayer store and reaches the real widgets at
  once (src/widgets/sync.ts), on any build that has widgets.
*/

type Shape = "medium" | "small" | "sky" | "hadith";

function Swatches({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1), paddingVertical: space(1.5), paddingHorizontal: space(1) }}>{children}</View>;
}

function Part({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ paddingVertical: space(1.5), paddingHorizontal: space(2), gap: space(1), alignItems: "center" }}>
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

export default function WidgetStudio() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const look = usePrayer((s) => s.widgetLook ?? null);
  const style = usePrayer((s) => s.widgetStyle ?? null);
  const [shape, setShape] = useState<Shape>("medium");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const set = (patch: Partial<WidgetStyle>) => {
    haptics.select();
    usePrayer.getState().setWidgetStyle({ ...(usePrayer.getState().widgetStyle ?? {}), ...patch });
  };
  /* Painting by hand: the background or accent tapped becomes the widget's own colours. */
  const paint = (patch: Partial<WidgetStyle>) => {
    set(patch);
    usePrayer.getState().setWidgetLook(CUSTOM);
  };
  const reset = () => {
    haptics.select();
    usePrayer.getState().setWidgetStyle(null);
    usePrayer.getState().setWidgetLook(null);
  };

  const m = mockDressed(mockMoment(now), style);
  const sky = mockSky(m, look, style);
  const w = Math.min(width - MARGIN * 2, 340);
  const h = w * 0.47;
  const own = look === CUSTOM;
  const mine = customSky(style);
  const hadith = pickHadith(new Date(now));
  const sw = { true: theme.colors.lapis, false: theme.colors.rule };
  const shapes: { value: Shape; label: string }[] = [
    { value: "medium", label: "Wide" },
    { value: "small", label: "Small" },
    { value: "sky", label: "Sky" },
    ...(hadithWidgetAvailable() ? [{ value: "hadith" as Shape, label: "Hadith" }] : []),
  ];
  const marks = [1, 1, 0, 0, 0];

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.paper }}>
      <Breath calm />
      <View style={{ height: insets.top + 52, paddingTop: insets.top + 6, paddingHorizontal: MARGIN, flexDirection: "row", alignItems: "flex-start" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace("/settings"))}>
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

      {/* The widget as designed. It stays put while the choices scroll. */}
      <View style={{ alignItems: "center", paddingTop: space(1), paddingBottom: space(1.5), gap: space(1.5) }}>
        <View style={{ height: h, justifyContent: "center" }} testID="studio-preview">
          {shape === "medium" ? <MockMedium m={m} sky={sky} now={now} w={w} marks={marks} style={style} /> : null}
          {shape === "small" ? <MockSmall m={m} sky={sky} now={now} w={h} marks={marks} style={style} /> : null}
          {shape === "sky" ? <MockSky m={m} sky={sky} now={now} w={h} style={style} /> : null}
          {shape === "hadith" ? <MockHadith text={hadith.text} source={hadith.source} sky={chosenSky(look, style) ?? WIDGET_LOOKS.paper} w={w} h={h} style={style} /> : null}
        </View>
        <View style={{ width: w }}>
          <Segmented value={shape} options={shapes} onChange={setShape} />
        </View>
      </View>

      <GroupGlass.Provider value>
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: MARGIN, paddingBottom: insets.bottom + space(4), gap: space(3) }}>
          <Group title="Colors">
            <Part title="Ready made" hint="Sky of the hour changes with each prayer.">
              <LookPicker />
            </Part>
            <Part title="Paint your own" hint="A background, then the color of the next prayer.">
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
              <Swatches>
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
                      hitSlop={4}
                      onPress={() => paint({ accent: k })}
                      style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, borderWidth: 2, borderColor: on ? theme.colors.lapis : theme.colors.rule, backgroundColor: mine.top }}
                    >
                      <Text maxFontSizeMultiplier={1.15} style={{ color: shown.glow, textAlign: "center" }}>
                        {a ? a.label : "Plain"}
                      </Text>
                    </Pressable>
                  );
                })}
              </Swatches>
            </Part>
          </Group>

          <Group title="Effects">
            <Part title="Background">
              <View style={{ alignSelf: "stretch" }}>
                <Segmented value={style?.blend ?? "fade"} options={BLENDS} onChange={(v) => set({ blend: v })} />
              </View>
            </Part>
            <Part title="A mark behind the text">
              <View style={{ alignSelf: "stretch" }}>
                <Segmented value={style?.motif ?? "none"} options={MOTIFS.map((x) => ({ value: x.value, label: x.label }))} onChange={(v) => set({ motif: v })} />
              </View>
            </Part>
          </Group>

          <Group title="What it shows" footer="The Lock Screen widgets keep the Lock Screen's own colors.">
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: space(1.25), paddingHorizontal: space(2) }}>
              <Text>Your city</Text>
              <Switch accessibilityLabel="Your city" value={!style?.hidePlace} onValueChange={(v) => set({ hidePlace: !v })} trackColor={sw} />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: space(1.25), paddingHorizontal: space(2) }}>
              <Text>Prayer dots</Text>
              <Switch accessibilityLabel="Prayer dots" value={!style?.hideDots} onValueChange={(v) => set({ hideDots: !v })} trackColor={sw} />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: space(1.25), paddingHorizontal: space(2) }}>
              <Text>Prayer names in Arabic</Text>
              <Switch accessibilityLabel="Prayer names in Arabic" value={style?.arabic === true} onValueChange={(v) => set({ arabic: v })} trackColor={sw} />
            </View>
          </Group>

          <Pressable accessibilityRole="button" accessibilityLabel="Start over" onPress={reset} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
            <Text color="lapis" style={{ textAlign: "center" }}>
              Start over
            </Text>
          </Pressable>
          <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
            Changes reach the widgets on your Home Screen in a few seconds.
          </Text>
        </ScrollView>
      </GroupGlass.Provider>
    </View>
  );
}
