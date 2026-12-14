import { Tabs } from "expo-router";
import type { ReactNode } from "react";
import { View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { COLUMN, SIDEBAR, WIDE } from "@/theme/web";
import { useTheme } from "@/theme/useTheme";

/*
  Web only: the five tabs. The phone uses the system tab bar (NativeTabs,
  _layout.tsx), which has no web form; its web stand-in is a row of pills
  drawn over the top of every page.

  A phone-width browser gets a bar along the bottom, as on the iPhone. A wide
  window gets the same five as a sidebar on the left, with the page in a
  centred column beside it (COLUMN), so nothing stretches across a desktop.

  The icons are drawn: SF Symbols exist only on Apple's systems.
*/
type Name = "home" | "read" | "map" | "today" | "barakah";

function TabIcon({ name, color, size }: { name: Name; color: string; size: number }) {
  const p = { stroke: color, strokeWidth: 1.7, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === "home" ? (
        <>
          <Circle cx={10.5} cy={10.5} r={6.5} {...p} />
          <Path d="M15.5 15.5 L20.5 20.5" {...p} />
        </>
      ) : name === "read" ? (
        <Path d="M12 6.5c-2-1.6-5-2-8-1.5v13c3-.5 6-.1 8 1.5 2-1.6 5-2 8-1.5V5c-3-.5-6-.1-8 1.5zM12 6.5v13" {...p} />
      ) : name === "map" ? (
        <>
          <Path d="M12 3.5v8.5h8.5A8.5 8.5 0 1 1 12 3.5z" {...p} />
          <Path d="M15 2.8A8.5 8.5 0 0 1 21.2 9H15z" {...p} />
        </>
      ) : name === "today" ? (
        <>
          <Path d="M6 3.5h11.5a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6a1.5 1.5 0 0 1-1.5-1.5v-14A1.5 1.5 0 0 1 6 3.5z" {...p} />
          <Path d="M9 9.5c1.5 1.2 3.5 1.2 5 0M11.5 13.5v.01" {...p} />
        </>
      ) : (
        <>
          <Path d="M5 19c0-8 5-13.5 14-14.5-.5 9-6 14.5-14 14.5z" {...p} />
          <Path d="M5 19l7.5-7.5" {...p} />
        </>
      )}
    </Svg>
  );
}

const TABS: { name: Name; title: string }[] = [
  { name: "home", title: "Search" },
  { name: "read", title: "Read" },
  { name: "map", title: "Progress" },
  { name: "today", title: "Learn" },
  { name: "barakah", title: "Barakah" },
];

export default function TabsLayout() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const c = theme.colors;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? "left" : "bottom",
        tabBarVariant: wide ? "material" : "uikit",
        tabBarLabelPosition: wide ? "beside-icon" : "below-icon",
        tabBarActiveTintColor: c.lapis,
        tabBarInactiveTintColor: c.inkSoft,
        tabBarActiveBackgroundColor: wide ? c.lapisWash : undefined,
        tabBarStyle: wide
          ? { backgroundColor: c.surface, borderRightColor: c.rule, borderRightWidth: 1, minWidth: SIDEBAR, paddingTop: 24 }
          : { backgroundColor: c.surface, borderTopColor: c.rule },
        tabBarItemStyle: wide ? { borderRadius: 12, marginHorizontal: 12, marginVertical: 2, justifyContent: "flex-start", paddingHorizontal: 12 } : undefined,
        tabBarLabelStyle: { fontFamily: "Satoshi-Medium", fontSize: wide ? 15 : 11 },
        /* Beside the sidebar, the page keeps to a readable column. */
        sceneStyle: { backgroundColor: c.paper },
      }}
      screenLayout={({ children }) => (wide ? <WideColumn>{children}</WideColumn> : children)}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, size }) => <TabIcon name={t.name} color={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}

/* The page, centred at COLUMN wide beside the sidebar. */
function WideColumn({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1, width: "100%", maxWidth: COLUMN, alignSelf: "center", overflow: "hidden" }}>{children}</View>;
}
