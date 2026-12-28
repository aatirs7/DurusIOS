import { useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { Text } from "@/components/Text";
import { withAlpha } from "@/theme/tokens";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  A surah's ayah numbers, six to a row, in a window that scrolls (owner, 28
  Dec, in place of the wheels). `from` to `to` is lit: the ends filled, what
  is between them a band. Opens with `from` in view.
*/
const ACROSS = 6;
const CELL = 42;
const ROW = 44;
export const GRID_W = ACROSS * CELL;

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row", height: ROW, alignItems: "center" },
  cell: { width: CELL, height: 36, alignItems: "center", justifyContent: "center" },
  band: { position: "absolute", top: 0, bottom: 0, backgroundColor: withAlpha(t.colors.lapis, 0.16) },
  dot: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  end: { backgroundColor: t.colors.lapis },
}));

export function NumberGrid({ count, from, to = from, label, onPick, rows = 5 }: { count: number; from: number; to?: number; label: (n: number) => string; onPick: (n: number) => void; rows?: number }) {
  const s = useStyles();
  const theme = useTheme();
  const lines = Math.ceil(count / ACROSS);
  const [starts] = useState(() => Array.from({ length: lines }, (_, i) => i * ACROSS + 1));
  /* Half a row over, so it is seen to go on. */
  const height = lines <= rows ? lines * ROW : (rows + 0.5) * ROW;
  const [first] = useState(() => Math.max(0, Math.min(Math.floor((from - 1) / ACROSS) - 1, lines - rows)));
  return (
    <FlatList
      testID="number-grid"
      data={starts}
      keyExtractor={String}
      style={{ width: GRID_W, height, flexGrow: 0 }}
      showsVerticalScrollIndicator={false}
      getItemLayout={(_, i) => ({ length: ROW, offset: ROW * i, index: i })}
      initialScrollIndex={first}
      initialNumToRender={rows + 2}
      extraData={`${from}-${to}`}
      renderItem={({ item }) => (
        <View style={s.row}>
          {Array.from({ length: Math.min(ACROSS, count - item + 1) }, (_, i) => item + i).map((n) => {
            const end = n === from || n === to;
            const run = to > from && n >= from && n <= to;
            return (
              <Pressable key={n} accessibilityRole="button" accessibilityLabel={label(n)} accessibilityState={{ selected: n >= from && n <= to }} onPress={() => onPick(n)} hitSlop={{ top: 4, bottom: 4 }} style={s.cell}>
                {run ? <View style={[s.band, { left: n === from ? CELL / 2 : 0, right: n === to ? CELL / 2 : 0 }]} /> : null}
                <View style={[s.dot, end && s.end]}>
                  <Text maxFontSizeMultiplier={1.1} style={{ fontSize: 15, lineHeight: 20, color: end ? theme.colors.paper : theme.colors.ink }}>
                    {`${n}`}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    />
  );
}
