import { useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { bookmarksNewestFirst } from "@/quran/bookmarks";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, refOf } from "@/quran/text";
import { usePrefs } from "@/state/prefs";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  The bookmarked ayahs, from the bookmark at the top of Read (owner, 17 Dec:
  "a little bookmark icon ... that you can click and browse your bookmarked
  ayahs"). Newest first. Each is its place and its Arabic; a tap opens the
  reader there.

  The mark on a card is the same bookmark as in the reader, and works the
  same way: filled is kept, a tap lets it go. The card stays until the sheet
  is closed, its mark hollow, so a slip of the finger is one more tap to put
  right.

  Arabic only: the Quran text is in the app, and a translation would have to
  be fetched for each one.
*/

/* The bookmark the reader draws (src/components/AyahZoom.tsx). */
export const BOOKMARK_PATH = "M6.5 3.5h11v17l-5.5-4-5.5 4z";

const useStyles = makeStyles((t) => ({
  title: { textAlign: "center", paddingBottom: space(1.5) },
  list: { paddingHorizontal: MARGIN, paddingBottom: space(2) },
  gap: { height: space(1) },
  card: { borderRadius: 22, backgroundColor: t.colors.paper, paddingVertical: space(1.5), paddingHorizontal: space(5), alignItems: "center", gap: space(0.25) },
  ar: { fontFamily: FONTS.quran, fontSize: 22, lineHeight: 42, color: t.colors.ink, writingDirection: "rtl", textAlign: "center" },
  mark: { position: "absolute", top: 0, right: 0, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", paddingHorizontal: MARGIN, paddingTop: space(1), paddingBottom: space(4) },
}));

export function BookmarksSheet({ visible, onClose, onOpen }: { visible: boolean; onClose: () => void; onOpen: (surah: number, ayah: number) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const bookmarks = usePrefs((st) => st.bookmarks);
  const toggleBookmark = usePrefs((st) => st.toggleBookmark);
  /* What the sheet opened with, so a card whose mark is let go keeps its place until the sheet closes. */
  const [rows, setRows] = useState<number[]>([]);
  useEffect(() => {
    if (!visible) return;
    const st = usePrefs.getState();
    setRows(bookmarksNewestFirst(st.bookmarks ?? [], st.bookmarkAt ?? {}));
  }, [visible]);

  return (
    <Sheet visible={visible} onClose={onClose} accessibilityLabel="Bookmarks" head={<Text variant="pageTitle" style={s.title}>Bookmarks</Text>}>
      {rows.length === 0 ? (
        <Text color="inkSoft" style={s.empty}>
          Tap an ayah while reading, then the bookmark, to keep it here.
        </Text>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(g) => String(g)}
          contentContainerStyle={s.list}
          ItemSeparatorComponent={() => <View style={s.gap} />}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          renderItem={({ item: g }) => {
            const at = refOf(g);
            const name = SURAHS[at.surah - 1].en;
            const kept = bookmarks.includes(g);
            return (
              <View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${name} ${at.surah}:${at.ayah}`}
                  accessibilityHint="Opens the reader at this ayah"
                  onPress={() => onOpen(at.surah, at.ayah)}
                  style={({ pressed }) => [s.card, { opacity: pressed ? 0.7 : kept ? 1 : 0.55 }]}
                >
                  <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                    {`${name} ${at.surah}:${at.ayah}`}
                  </Text>
                  <Text selectable={false} numberOfLines={3} style={s.ar}>
                    {ayahForDisplay(g)}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={kept ? "Remove bookmark" : "Bookmark"}
                  hitSlop={4}
                  onPress={() => {
                    haptics.select();
                    toggleBookmark(g);
                  }}
                  style={s.mark}
                >
                  <Svg width={16} height={16} viewBox="0 0 24 24">
                    <Path d={BOOKMARK_PATH} stroke={theme.colors.lapis} strokeWidth={1.8} strokeLinejoin="round" fill={kept ? theme.colors.lapis : "none"} />
                  </Svg>
                </Pressable>
              </View>
            );
          }}
        />
      )}
    </Sheet>
  );
}
