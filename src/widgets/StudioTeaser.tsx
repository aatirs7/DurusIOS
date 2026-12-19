import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";

import { Group, LinkRow } from "@/components/Group";
import { usePrayer } from "@/state/prayer";
import { MARGIN, space } from "@/theme/layout";

import { MockMedium, mockDressed, mockMoment, mockSky } from "./Mock";
import { designFor } from "./style";

/* Under "Widget studio" in Settings: the widget as it is now, and the way in. */
export function StudioTeaser() {
  const { width } = useWindowDimensions();
  const sharedLook = usePrayer((s) => s.widgetLook ?? null);
  const sharedStyle = usePrayer((s) => s.widgetStyle ?? null);
  const designs = usePrayer((s) => s.widgetDesigns ?? null);
  const { look, style } = designFor("wide", designs, sharedLook, sharedStyle);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const m = mockDressed(mockMoment(now), style);
  const w = Math.min(width - MARGIN * 2 - space(4), 300);
  return (
    <View style={{ gap: space(2), paddingTop: space(1), paddingBottom: space(1) }}>
      <View style={{ alignItems: "center", paddingVertical: space(1) }}>
        <MockMedium m={m} sky={mockSky(m, look, style)} now={now} w={w} marks={[1, 1, 0, 0, 0]} style={style} />
      </View>
      <Group>
        <LinkRow label="Open the widget studio" hint="Colors, effects and what it shows" onPress={() => router.push("/widgets" as never)} />
      </Group>
    </View>
  );
}
