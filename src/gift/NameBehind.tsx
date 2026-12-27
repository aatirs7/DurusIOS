import { View } from "react-native";

import { Arabic } from "@/components/Arabic";
import { useExtras } from "@/state/extras";

/*
  Her name in Arabic, large and very faint behind the greeting on Search
  (owner, 25 Dec). The spelling comes from the server with the gift. It is
  decoration: it takes no touches and is not read out. For everyone else, the
  giver too (owner, 26 Dec), it is nothing at all.
*/
export function NameBehind() {
  const name = useExtras((s) => (s.gift?.role === "her" ? (s.gift.nameArabic ?? null) : null));
  if (!name) return null;
  return (
    <View testID="name-behind" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", top: -34, left: 0, right: 0, alignItems: "center", opacity: 0.11 }}>
      <Arabic color="lapis" allowFontScaling={false} numberOfLines={1} style={{ fontSize: 104, lineHeight: 180, textAlign: "center" }}>
        {name}
      </Arabic>
    </View>
  );
}
