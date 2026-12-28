import { useRef, useState } from "react";
import { FlatList, Pressable, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { RADIUS, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Which ayahs to repeat (owner, 17 Dec: "click that pill and set any custom
  verses to repeat, like 1 through 6 or 6 to 9", then "more minimal, smaller,
  don't need a whole half sheet"): a small glass card over that pill, two
  little wheels and a tick. A tap anywhere else puts it away. Turned past each
  other, the smaller is simply the start. Mounted plainly, never faded.
*/
const ROW = 34;
const SHOWN = 3;

const useStyles = makeStyles((t) => ({
  away: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  place: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  card: { flexDirection: "row", alignItems: "center", gap: space(1), borderRadius: 26, paddingVertical: space(0.75), paddingLeft: space(1.25), paddingRight: space(1.25), overflow: "hidden" },
  wheel: { width: 56, height: ROW * SHOWN },
  band: { position: "absolute", left: 0, right: 0, top: ROW * ((SHOWN - 1) / 2), height: ROW, borderRadius: RADIUS.pill, backgroundColor: t.colors.lapisWash },
  row: { height: ROW, alignItems: "center", justifyContent: "center" },
  go: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", marginLeft: space(0.5), backgroundColor: t.colors.lapis },
}));

function Wheel({ name, count, value, onChange }: { name: string; count: number; value: number; onChange: (n: number) => void }) {
  const s = useStyles();
  const list = useRef<FlatList<number>>(null);
  const [numbers] = useState(() => Array.from({ length: count }, (_, i) => i + 1));
  const clamp = (n: number) => Math.min(count, Math.max(1, n));
  const last = useRef(value);
  const pick = (n: number) => {
    if (n === last.current) return;
    last.current = n;
    haptics.select();
    onChange(n);
  };
  return (
    <View
      style={s.wheel}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={name}
      accessibilityValue={{ text: `Ayah ${value}` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => {
        const n = clamp(value + (e.nativeEvent.actionName === "increment" ? 1 : -1));
        pick(n);
        list.current?.scrollToOffset({ offset: (n - 1) * ROW, animated: false });
      }}
    >
      <View style={s.band} pointerEvents="none" />
      <FlatList
        ref={list}
        testID={`wheel-${name}`}
        data={numbers}
        keyExtractor={String}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        snapToInterval={ROW}
        decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: ROW * ((SHOWN - 1) / 2) }}
        getItemLayout={(_, i) => ({ length: ROW, offset: ROW * i, index: i })}
        initialScrollIndex={value - 1}
        initialNumToRender={SHOWN + 2}
        scrollEventThrottle={16}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => pick(clamp(Math.round(e.nativeEvent.contentOffset.y / ROW) + 1))}
        renderItem={({ item }) => (
          <Pressable style={s.row} onPress={() => list.current?.scrollToOffset({ offset: (item - 1) * ROW, animated: true })}>
            <Text color={item === value ? "lapis" : "inkFaint"} maxFontSizeMultiplier={1.1} style={{ fontSize: 18, lineHeight: 26 }}>
              {`${item}`}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

export type AyahRange = { from: number; to: number };

export function RepeatPicker({ ayahs, range, bottom, onClose, onRepeat }: { ayahs: number; range: AyahRange; bottom: number; onClose: () => void; onRepeat: (r: AyahRange) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  const a = Math.min(from, to);
  const b = Math.max(from, to);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Close the ayahs to repeat" onPress={onClose} style={s.away} />
      <View style={[s.place, { bottom }]} pointerEvents="box-none">
        <Glass style={s.card}>
          <Wheel name="From" count={ayahs} value={from} onChange={setFrom} />
          <Text variant="label" color="inkSoft">
            to
          </Text>
          <Wheel name="To" count={ayahs} value={to} onChange={setTo} />
          <Pressable accessibilityRole="button" accessibilityLabel={a === b ? `Repeat ayah ${a}` : `Repeat ayahs ${a} to ${b}`} onPress={() => onRepeat({ from: a, to: b })} hitSlop={8} style={s.go}>
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={theme.colors.paper} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </Pressable>
        </Glass>
      </View>
    </>
  );
}
