import { Fragment } from "react";
import type { TextStyle } from "react-native";

import { Text } from "@/components/Text";
import { useRecitedWord } from "@/lib/recitation";
import { plain, runs } from "@/quran/mushafPage";
import type { TAJWEED } from "@/theme/tokens";

/*
  An ayah on the flowing page in its tajweed colours (owner, 17 Dec: the
  button on both mushaf looks). The words are the printed mushaf's, in its own
  typeface, since only that text carries the rules.
*/
type Palette = (typeof TAJWEED)["light" | "dark"];
type Props = { words: readonly string[]; style: TextStyle; palette: Palette };

export function ColouredAyah({ words, style, palette, now, lit }: Props & { now?: number; lit?: TextStyle }) {
  return (
    <Text selectable={false} testID="coloured-ayah" style={style}>
      {words.map((w, i) => (
        <Fragment key={i}>
          {i > 0 ? " " : null}
          {now === i + 1 ? (
            <Text selectable={false} style={[style, lit]}>
              {plain(w)}
            </Text>
          ) : (
            runs(w).map((r, k) =>
              r.rule ? (
                <Text key={k} selectable={false} style={[style, { color: palette[r.rule] }]}>
                  {r.text}
                </Text>
              ) : (
                r.text
              ),
            )
          )}
        </Fragment>
      ))}
    </Text>
  );
}

/* The one being recited: the word said is lit, the rest keep their colours. */
export function HeardColouredAyah(p: Props & { surah: number; ayah: number; lit: TextStyle }) {
  return <ColouredAyah {...p} now={useRecitedWord(p.surah, p.ayah)} />;
}
