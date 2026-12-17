import { Fragment } from "react";
import type { TextStyle } from "react-native";

import { Text } from "@/components/Text";
import { useRecitedWord } from "@/lib/recitation";

/*
  The ayah being listened to: the word being recited in lapis with a soft
  glow, the rest as they were (owner, 17 Dec: light the exact part, not the
  whole ayah). It follows the recitation itself, so the row around it, and
  every other row, stays as drawn. Without word times for this ayah, the
  whole ayah is lit instead.
*/
export function HeardAyah({ surah, ayah, words, style, lit, known }: { surah: number; ayah: number; words: string[]; style: TextStyle; lit: TextStyle; known?: (i: number) => TextStyle | null }) {
  const word = useRecitedWord(surah, ayah);
  if (word === undefined)
    return (
      <Text selectable={false} testID="heard-ayah" style={[style, lit]}>
        {words.join(" ")}
      </Text>
    );
  return (
    <Text selectable={false} style={style}>
      {words.map((w, i) => {
        const now = i + 1 === word;
        const line = known?.(i) ?? null;
        return (
          <Fragment key={i}>
            {i > 0 ? " " : null}
            {now || line ? (
              <Text selectable={false} testID={now ? "heard-word" : undefined} style={[style, line, now && lit]}>
                {w}
              </Text>
            ) : (
              w
            )}
          </Fragment>
        );
      })}
    </Text>
  );
}
