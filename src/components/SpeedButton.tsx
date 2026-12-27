import { Pressable, type StyleProp, type ViewStyle } from "react-native";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { nextSpeed, speedLabel, speedOf } from "@/lib/listenSpeed";
import { usePrefs } from "@/state/prefs";

/*
  How fast recitations play: one small label that goes round the speeds at a
  tap (18 Dec). It is kept, and changes what is playing at once.
*/
export function SpeedButton({ soft, on, style }: { soft: string; on: string; style?: StyleProp<ViewStyle> }) {
  const speed = speedOf(usePrefs((st) => st.listenSpeed));
  const setSpeed = usePrefs((st) => st.setListenSpeed);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Speed ${speedLabel(speed)}. Change the speed`}
      hitSlop={8}
      onPress={() => {
        haptics.select();
        setSpeed(nextSpeed(speed));
      }}
      style={style}
    >
      <Text variant="label" maxFontSizeMultiplier={1.2} style={{ color: speed === 1 ? soft : on, textAlign: "center" }}>
        {speedLabel(speed)}
      </Text>
    </Pressable>
  );
}
