import { useRef, useState } from "react";
import { FlatList, Modal, Pressable, View } from "react-native";

import { Backdrop } from "@/components/Backdrop";
import { GlassCard } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { SURAHS } from "@/quran/tanzil";
import { RADIUS, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

const ACROSS = 6;
const CELL = 46;
const ROW = 48;
const ROWS = 5;

const useStyles = makeStyles((t) => ({
  middle: { flex: 1, alignItems: "center", justifyContent: "center" },
  card: { borderRadius: 34, padding: space(2.5), gap: space(2), alignItems: "center", overflow: "hidden" },
  title: { fontFamily: FONTS.uiMedium, fontSize: 21, lineHeight: 28, textAlign: "center" },
  row: { flexDirection: "row", height: ROW, alignItems: "center" },
  cell: { width: CELL, height: ROW, alignItems: "center", justifyContent: "center" },
  dot: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  here: { backgroundColor: t.colors.lapis },
  jumps: { flexDirection: "row", borderRadius: RADIUS.pill, backgroundColor: withAlpha(t.colors.lapis, 0.1) },
  jump: { width: CELL, height: 34, borderRadius: RADIUS.pill, alignItems: "center", justifyContent: "center" },
}));

/* Where a long surah's numbers can be jumped to: every 25, or every 50 past 150 ayahs. Six at most, as wide as the grid. */
export function jumpsOf(ayahs: number): number[] {
  if (ayahs <= 60) return [];
  const by = ayahs <= 150 ? 25 : 50;
  return [1, ...Array.from({ length: Math.ceil(ayahs / by) - 1 }, (_, i) => (i + 1) * by)];
}

/*
  Another ayah of the surah being read, from a tap on an ayah's number (owner,
  28 Dec): its numbers on glass over the blurred page, opened at the one
  tapped, with a line of jumps under a long surah's. A number goes there; a
  tap outside puts it away.
*/
export function AyahPicker({ surah, ayah, onClose, onGo }: { surah: number; ayah: number; onClose: () => void; onGo: (ayah: number) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const { colors: c } = theme;
  const meta = SURAHS[surah - 1];
  const list = useRef<FlatList<number>>(null);
  const lines = Math.ceil(meta.ayahs / ACROSS);
  const [starts] = useState(() => Array.from({ length: lines }, (_, i) => i * ACROSS + 1));
  const lineOf = (n: number, above: number) => Math.max(0, Math.min(Math.floor((n - 1) / ACROSS) - above, lines - ROWS));
  const jumps = jumpsOf(meta.ayahs);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Backdrop onPress={onClose} dark={theme.dark}>
        <View style={s.middle} pointerEvents="box-none">
          <Pressable onPress={() => {}} accessible={false}>
            <GlassCard dark={theme.dark} fill={withAlpha(c.surface, 0.55)} edge={withAlpha(c.surface, 0.8)} style={s.card}>
              <View style={{ alignItems: "center", maxWidth: ACROSS * CELL }}>
                <Text style={s.title}>{meta.en}</Text>
                <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                  {`Ayah ${ayah} of ${meta.ayahs}`}
                </Text>
              </View>
              <FlatList
                ref={list}
                testID="number-grid"
                data={starts}
                keyExtractor={String}
                /* Half a row over, so it is seen to go on. */
                style={{ width: ACROSS * CELL, height: lines <= ROWS ? lines * ROW : (ROWS + 0.5) * ROW, flexGrow: 0 }}
                showsVerticalScrollIndicator={false}
                getItemLayout={(_, i) => ({ length: ROW, offset: ROW * i, index: i })}
                initialScrollIndex={lineOf(ayah, 2)}
                initialNumToRender={ROWS + 2}
                renderItem={({ item }) => (
                  <View style={s.row}>
                    {Array.from({ length: Math.min(ACROSS, meta.ayahs - item + 1) }, (_, i) => item + i).map((n) => (
                      <Pressable
                        key={n}
                        accessibilityRole="button"
                        accessibilityLabel={`Go to ayah ${n}`}
                        accessibilityState={{ selected: n === ayah }}
                        onPress={() => {
                          haptics.select();
                          onGo(n);
                        }}
                        style={s.cell}
                      >
                        {({ pressed }) => (
                          <View style={[s.dot, pressed && { backgroundColor: withAlpha(c.lapis, 0.14) }, n === ayah && s.here]}>
                            <Text maxFontSizeMultiplier={1.1} style={{ fontFamily: n === ayah ? FONTS.uiMedium : FONTS.uiRegular, fontSize: 17, lineHeight: 22, color: n === ayah ? c.paper : c.ink }}>
                              {`${n}`}
                            </Text>
                          </View>
                        )}
                      </Pressable>
                    ))}
                  </View>
                )}
              />
              {jumps.length ? (
                <View style={s.jumps}>
                  {jumps.map((n) => (
                    <Pressable
                      key={n}
                      accessibilityRole="button"
                      accessibilityLabel={`Show the numbers from ${n}`}
                      onPress={() => {
                        haptics.select();
                        list.current?.scrollToIndex({ index: lineOf(n, 0), animated: true });
                      }}
                      style={({ pressed }) => [s.jump, pressed && { backgroundColor: withAlpha(c.lapis, 0.16) }]}
                    >
                      <Text variant="label" color="lapis" maxFontSizeMultiplier={1.1}>
                        {`${n}`}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </GlassCard>
          </Pressable>
        </View>
      </Backdrop>
    </Modal>
  );
}
