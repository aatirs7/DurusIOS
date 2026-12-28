import { useState } from "react";
import { Pressable, View } from "react-native";

import { Glass } from "@/components/Glass";
import { NumberGrid } from "@/components/NumberGrid";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { RADIUS, space } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";

/*
  Which ayahs to repeat (owner, 17 Dec: "click that pill and set any custom
  verses to repeat, like 1 through 6 or 6 to 9", then "more minimal, smaller,
  don't need a whole half sheet"): a small card over that pill. The first tap
  is where the run starts, the second where it ends, either way round; another
  starts over (28 Dec, in place of two wheels, which the owner did not like).
  A tap anywhere else puts it away. Mounted plainly, never faded.
*/
const useStyles = makeStyles((t) => ({
  away: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  place: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  frame: { borderRadius: 30, padding: space(1), overflow: "hidden" },
  panel: { borderRadius: 24, backgroundColor: t.colors.paper, padding: space(1.5), gap: space(1), alignItems: "center" },
  go: { alignSelf: "stretch", height: 42, borderRadius: RADIUS.pill, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapis },
}));

export type AyahRange = { from: number; to: number };

export function RepeatPicker({ ayahs, range, bottom, onClose, onRepeat }: { ayahs: number; range: AyahRange; bottom: number; onClose: () => void; onRepeat: (r: AyahRange) => void }) {
  const s = useStyles();
  const [run, setRun] = useState(range);
  /* One end chosen: the next tap is the other. */
  const [half, setHalf] = useState(false);
  const { from, to } = run;
  const pick = (n: number) => {
    haptics.select();
    setRun(half ? { from: Math.min(from, n), to: Math.max(from, n) } : { from: n, to: n });
    setHalf(!half);
  };
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Close the ayahs to repeat" onPress={onClose} style={s.away} />
      <View style={[s.place, { bottom }]} pointerEvents="box-none">
        <Glass style={s.frame}>
          <View style={s.panel}>
            <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
              {half ? "Now the last ayah" : "Tap the first ayah, then the last"}
            </Text>
            <NumberGrid count={ayahs} from={from} to={to} rows={3} label={(n) => `Ayah ${n} of the repeat`} onPick={pick} />
            <Pressable accessibilityRole="button" onPress={() => onRepeat(run)} style={s.go}>
              <Text color="paper">{from === to ? `Repeat ayah ${from}` : `Repeat ${from} to ${to}`}</Text>
            </Pressable>
          </View>
        </Glass>
      </View>
    </>
  );
}
