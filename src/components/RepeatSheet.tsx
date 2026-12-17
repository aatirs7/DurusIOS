import { useEffect, useRef, useState } from "react";
import { FlatList, Pressable, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";

import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";

/*
  Which ayahs to repeat (owner, 17 Dec: "click that pill and set any custom
  verses to repeat, like 1 through 6 or 6 to 9"). Two wheels, from and to, and
  one button. Turned past each other, the smaller is simply the start.
*/
const ROW = 44;
const SHOWN = 5;

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: MARGIN, gap: space(2), paddingBottom: space(1) },
  title: { textAlign: "center" },
  wheels: { flexDirection: "row", gap: space(2) },
  wheel: { flex: 1, height: ROW * SHOWN },
  band: { position: "absolute", left: 0, right: 0, top: ROW * ((SHOWN - 1) / 2), height: ROW, borderRadius: RADIUS.card, backgroundColor: t.colors.lapisWash },
  row: { height: ROW, alignItems: "center", justifyContent: "center" },
  labels: { flexDirection: "row", gap: space(2) },
  label: { flex: 1, textAlign: "center" },
  go: { height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapis },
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
            <Text color={item === value ? "lapis" : "inkFaint"} maxFontSizeMultiplier={1.1} style={{ fontSize: 20, lineHeight: 28 }}>
              {`${item}`}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

export type AyahRange = { from: number; to: number };

export function RepeatSheet({ visible, name, ayahs, range, onClose, onRepeat }: { visible: boolean; name: string; ayahs: number; range: AyahRange; onClose: () => void; onRepeat: (r: AyahRange) => void }) {
  const s = useStyles();
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  /* The wheels open on what is repeating now; a new key lays them out there. */
  const [opened, setOpened] = useState(0);
  useEffect(() => {
    if (!visible) return;
    setFrom(range.from);
    setTo(range.to);
    setOpened((k) => k + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const a = Math.min(from, to);
  const b = Math.max(from, to);
  return (
    <Sheet visible={visible} onClose={onClose} accessibilityLabel="Ayahs to repeat" head={<Text variant="pageTitle" style={s.title}>Repeat</Text>}>
      <View style={s.body}>
        <Text variant="label" color="inkSoft" style={s.title}>
          {name}
        </Text>
        <View style={s.labels}>
          <Text variant="label" color="inkSoft" style={s.label}>
            From ayah
          </Text>
          <Text variant="label" color="inkSoft" style={s.label}>
            To ayah
          </Text>
        </View>
        <View key={opened} style={s.wheels}>
          <Wheel name="From" count={ayahs} value={from} onChange={setFrom} />
          <Wheel name="To" count={ayahs} value={to} onChange={setTo} />
        </View>
        <Pressable accessibilityRole="button" onPress={() => onRepeat({ from: a, to: b })} style={s.go}>
          <Text color="paper">{a === b ? `Repeat ayah ${a}` : `Repeat ayahs ${a} to ${b}`}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}
