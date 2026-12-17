import { requireOptionalNativeModule } from "expo-modules-core";
import { Component, useState, type ReactNode, type Ref } from "react";
import { Platform, Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Animated, { interpolate, interpolateColor, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";

import { Glass } from "@/components/Glass";
import { RADIUS, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  The row of tabs at the top of Progress. On an iPhone it is the system's own
  segmented control, drawn by SwiftUI (@expo/ui, in the app since the prayer
  widgets), so its glass is the same as the tab bar's at the bottom: the
  owner, 17 Dec, of two hand made tries at that glass: "the top one is
  horrible. Why can't you just take the same thing from the bottom". It
  moves to the page being swiped to as soon as that page is the nearer one.

  Where SwiftUI is not there (the web, tests, or if it ever fails to draw),
  a plain row whose tint glides with the pages.
*/

type Props = { labels: readonly string[]; page: number; at: SharedValue<number>; onPress: (i: number) => void; barRef?: Ref<View> };

type Ui = { swift: typeof import("@expo/ui/swift-ui"); mod: typeof import("@expo/ui/swift-ui/modifiers") };
let ui: Ui | null | undefined;
function loadUi(): Ui | null {
  if (ui !== undefined) return ui;
  try {
    ui =
      Platform.OS === "ios" && requireOptionalNativeModule("ExpoUI")
        ? // eslint-disable-next-line @typescript-eslint/no-require-imports
          { swift: require("@expo/ui/swift-ui"), mod: require("@expo/ui/swift-ui/modifiers") }
        : null;
  } catch {
    ui = null;
  }
  return ui;
}

class Safely extends Component<{ or: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.or : this.props.children;
  }
}

export function GlideTabs(props: Props) {
  const m = loadUi();
  const plain = <PlainTabs {...props} />;
  return m ? (
    <Safely or={plain}>
      <SystemTabs {...props} ui={m} />
    </Safely>
  ) : (
    plain
  );
}

/* Wide enough for five short names, never wider than the page. */
const WIDE = 340;

function SystemTabs({ labels, page, at, onPress, barRef, ui: { swift, mod } }: Props & { ui: Ui }) {
  const theme = useTheme();
  /* The page nearest the finger while swiping; the pager's own page once it rests. */
  const [near, setNear] = useState(page);
  const [was, setWas] = useState(page);
  if (was !== page) {
    setWas(page);
    setNear(page);
  }
  useAnimatedReaction(
    () => Math.round(at.value),
    (now, before) => {
      if (before !== null && now !== before) runOnJS(setNear)(now);
    },
  );
  const { Host, Picker, Text } = swift;
  return (
    <View ref={barRef} collapsable={false} style={{ alignSelf: "center", width: WIDE, maxWidth: "100%" }}>
      {/* A set height: one measured from SwiftUI could come back as none, and the row would be gone. */}
      <Host colorScheme={theme.dark ? "dark" : "light"} style={{ width: "100%", height: 40 }}>
        <Picker
          label="Progress views"
          selection={near}
          onSelectionChange={(i: number) => {
            setNear(i);
            onPress(i);
          }}
          modifiers={[mod.pickerStyle("segmented")]}
        >
          {labels.map((label, i) => (
            <Text key={label} modifiers={[mod.tag(i)]}>
              {label}
            </Text>
          ))}
        </Picker>
      </Host>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  wrap: { alignSelf: "center" },
  bar: { ...StyleSheet.absoluteFillObject, borderRadius: RADIUS.pill, overflow: "hidden" },
  row: { flexDirection: "row", padding: 3 },
  item: { paddingVertical: 7, paddingHorizontal: space(1.5) },
  pill: { position: "absolute", left: 0, top: 3, bottom: 3, borderRadius: RADIUS.pill },
}));

function PlainTabs({ labels, page, at, onPress, barRef }: Props) {
  const s = useStyles();
  const theme = useTheme();
  /* Each name's place, measured; zeros until then. */
  const xs = useSharedValue<number[]>(labels.map(() => 0));
  const ws = useSharedValue<number[]>(labels.map(() => 0));
  const steps = labels.map((_, i) => i);
  const measure = (i: number) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    xs.value = xs.value.map((v, k) => (k === i ? x : v));
    ws.value = ws.value.map((v, k) => (k === i ? width : v));
  };
  const place = useAnimatedStyle(() => ({
    width: interpolate(at.value, steps, ws.value, "clamp"),
    transform: [{ translateX: interpolate(at.value, steps, xs.value, "clamp") }],
  }));
  return (
    <View ref={barRef} collapsable={false} style={s.wrap}>
      <Glass style={s.bar} />
      <Animated.View pointerEvents="none" style={[s.pill, { backgroundColor: theme.colors.lapisWash }, place]} />
      <View style={s.row}>
        {labels.map((label, i) => (
          <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: page === i }} onPress={() => onPress(i)} onLayout={measure(i)} style={s.item}>
            <Name label={label} i={i} at={at} on={theme.colors.lapis} off={theme.colors.inkSoft} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Name({ label, i, at, on, off }: { label: string; i: number; at: SharedValue<number>; on: string; off: string }) {
  const ink = useAnimatedStyle(() => ({ color: interpolateColor(Math.min(1, Math.abs(at.value - i)), [0, 1], [on, off]) }));
  return <Animated.Text style={[{ fontFamily: FONTS.uiRegular, fontSize: 13, lineHeight: 17 }, ink]}>{label}</Animated.Text>;
}
