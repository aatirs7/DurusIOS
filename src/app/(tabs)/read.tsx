import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Keyboard, Pressable, TextInput, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { BOOKMARK_PATH, BookmarksSheet } from "@/components/BookmarksSheet";
import { Breath } from "@/components/Breath";
import { Glass } from "@/components/Glass";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { spot } from "@/lib/guide";
import { haptics } from "@/lib/haptics";
import { findAyah, findSurahs } from "@/quran/search";
import { countRange } from "@/quran/status";
import { JUZ_STARTS, SURAHS } from "@/quran/tanzil";
import { refOf } from "@/quran/text";
import { usePrefs } from "@/state/prefs";
import { useStatusMaps } from "@/state/quranStatus";
import { FONTS } from "@/theme/typography";
import { space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Read: where you left off, then all 114 surahs.

  Rows are Liquid Glass cards over the breathing light, at the owner's ask,
  so Read matches Search. Each row carries two small status marks, saffron for memorized and teal for
  understood, filled in proportion to how much of the surah is marked. Tapping
  a row opens the reader as a root screen.
*/

const useStyles = makeStyles((t) => ({
  head: {
    alignItems: "center",
    gap: space(0.5),
    paddingTop: space(2),
    paddingBottom: space(2.5),
  },
  resume: {
    borderRadius: 24,
    padding: space(2.5),
    alignItems: "center",
    gap: space(0.5),
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: space(1.25),
    paddingHorizontal: space(1.5),
    gap: space(1.5),
    borderRadius: 20,
    overflow: "hidden",
  },
  gapRow: { height: space(1) },
  chip: {
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: space(1.5),
    overflow: "hidden",
  },
  num: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: t.colors.rule,
    alignItems: "center",
    justifyContent: "center",
  },
  names: { flex: 1, gap: 2 },
  ar: {
    fontFamily: FONTS.quran,
    fontSize: 22,
    lineHeight: 42,
    color: t.colors.ink,
    writingDirection: "rtl",
  },
  right: { alignItems: "flex-end", gap: 4 },
  bars: { flexDirection: "row", gap: 4 },
  bar: {
    width: 22,
    height: 4,
    borderRadius: 2,
    backgroundColor: t.colors.surfaceSunk,
    overflow: "hidden",
  },
  rule: { height: 1, backgroundColor: t.colors.rule },
  seg: {
    flexDirection: "row",
    alignSelf: "center",
    borderRadius: 999,
    padding: 3,
    marginBottom: space(1.5),
    overflow: "hidden",
  },
  segItem: {
    paddingVertical: 7,
    paddingHorizontal: space(3),
    borderRadius: 999,
  },
  segOn: { backgroundColor: t.colors.lapisWash },
  find: {
    flexDirection: "row",
    alignItems: "center",
    gap: space(1),
    height: 44,
    borderRadius: 22,
    paddingHorizontal: space(1.5),
    marginTop: space(1),
    marginBottom: space(1.5),
    overflow: "hidden",
  },
  findInput: { flex: 1, fontFamily: FONTS.uiRegular, fontSize: 16, color: t.colors.ink, paddingVertical: 0 },
}));

function Bar({ fraction, color }: { fraction: number; color: string }) {
  const s = useStyles();
  return (
    <View style={s.bar}>
      <View
        style={{
          width: `${Math.round(fraction * 100)}%`,
          height: 4,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export default function Read() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const maps = useStatusMaps();
  const lastRead = usePrefs((st) => st.lastRead);
  const bookmarks = usePrefs((st) => st.bookmarks);
  const [by, setBy] = useState<"surah" | "juz">("surah");
  /* The bookmarked ayahs, from the bookmark beside the "?" (owner, 17 Dec). */
  const [marksOpen, setMarksOpen] = useState(false);
  /* Find a surah (owner, 14 Dec: there was no way to look one up here): by number, name or meaning. */
  const [find, setFind] = useState("");
  const finding = find.trim().length > 0;
  /* "2:255" or "kahf 10": a place to go straight to, with its surah as the only row. */
  const place = useMemo(() => findAyah(find), [find]);
  const found = useMemo(
    () => (place ? [SURAHS[place.surah - 1]] : findSurahs(find).map((n) => SURAHS[n - 1])),
    [find, place],
  );
  const goToPlace = () => {
    if (!place || place.ayah === null) return;
    Keyboard.dismiss();
    router.push(`/surah/${place.surah}?ayah=${place.ayah}`);
  };
  const juzRows = useMemo(
    () => JUZ_STARTS.map((start, i) => ({ juz: i + 1, ...refOf(start) })),
    [],
  );

  const fractions = useMemo(() => {
    return SURAHS.map((x) => ({
      m: countRange(maps.memorized, x.start, x.start + x.ayahs) / x.ayahs,
      u: countRange(maps.understood, x.start, x.start + x.ayahs) / x.ayahs,
    }));
  }, [maps]);

  /* Drawn like the "?" beside it and the gear across from it: a flat lapis glyph, no box. */
  const topBar = (
    <TopBar
      title="Read"
      subtitle="The Quran, surah by surah"
      guide="read"
      left={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bookmarks"
          hitSlop={4}
          onPress={() => {
            haptics.select();
            Keyboard.dismiss();
            setMarksOpen(true);
          }}
          style={({ pressed }) => ({ width: 32, height: 40, alignItems: "center", justifyContent: "center", opacity: pressed ? 1 : 0.7 })}
        >
          <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
            <Path d={BOOKMARK_PATH} stroke={theme.colors.lapis} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Pressable>
      }
    />
  );
  const marksSheet = (
    <BookmarksSheet
      visible={marksOpen}
      onClose={() => setMarksOpen(false)}
      onOpen={(surah, ayah) => {
        setMarksOpen(false);
        router.push(`/surah/${surah}?ayah=${ayah}`);
      }}
    />
  );

  const findBar = (
    <Glass ref={spot("read.find")} interactive style={s.find}>
      <Svg width={17} height={17} viewBox="0 0 24 24">
        <Circle cx={11} cy={11} r={6.5} stroke={theme.colors.inkSoft} strokeWidth={2} fill="none" />
        <Path d="M16 16l4.5 4.5" stroke={theme.colors.inkSoft} strokeWidth={2} strokeLinecap="round" />
      </Svg>
      <TextInput
        value={find}
        onChangeText={setFind}
        onSubmitEditing={goToPlace}
        placeholder="Find a surah, or 2:255"
        placeholderTextColor={theme.colors.inkFaint}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="while-editing"
        accessibilityLabel="Find a surah"
        style={s.findInput}
      />
    </Glass>
  );

  /* While finding, the list is just the matches. */
  const header = finding ? (
    place ? (
      place.ayah === null ? (
        <Text color="inkSoft" style={{ textAlign: "center", paddingVertical: space(2) }}>
          {`${SURAHS[place.surah - 1].en} has ${SURAHS[place.surah - 1].ayahs} ayahs`}
        </Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Go to ${SURAHS[place.surah - 1].en}, ayah ${place.ayah}`}
          onPress={goToPlace}
          style={{ marginTop: space(1.5), marginBottom: space(2) }}
        >
          <Glass interactive style={s.resume}>
            <Text variant="eyebrow" color="inkSoft">
              {`Go to ${place.surah}:${place.ayah}`}
            </Text>
            <Text selectable={false} style={[s.ar, { fontSize: 28, lineHeight: 52 }]}>
              {SURAHS[place.surah - 1].ar}
            </Text>
            <Text>{`${SURAHS[place.surah - 1].en}, ayah ${place.ayah}`}</Text>
          </Glass>
        </Pressable>
      )
    ) : found.length === 0 ? (
      <Text color="inkSoft" style={{ textAlign: "center", paddingTop: space(3) }}>
        No surah by that name or number
      </Text>
    ) : (
      <View style={{ height: space(1.5) }} />
    )
  ) : (
    <>
      {lastRead ? (
        <Pressable
          ref={spot("read.resume")}
          accessibilityRole="button"
          onPress={() =>
            router.push(`/surah/${lastRead.surah}?ayah=${lastRead.ayah}&top=1`)
          }
          style={{ marginBottom: space(2.5) }}
        >
          <Glass interactive style={s.resume}>
            <Text variant="eyebrow" color="inkSoft">
              Continue reading
            </Text>
            <Text
              selectable={false}
              style={[s.ar, { fontSize: 28, lineHeight: 52 }]}
            >
              {SURAHS[lastRead.surah - 1].ar}
            </Text>
            <Text>{`${SURAHS[lastRead.surah - 1].en}, ayah ${lastRead.ayah}`}</Text>
          </Glass>
        </Pressable>
      ) : null}
      {bookmarks.length > 0 ? (
        <View style={{ paddingBottom: space(2.5), gap: space(1) }}>
          <Text
            variant="eyebrow"
            color="inkSoft"
            style={{ textAlign: "center" }}
          >
            Bookmarks
          </Text>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: space(1),
            }}
          >
            {bookmarks.slice(0, 12).map((g) => {
              const at = refOf(g);
              return (
                <Pressable
                  key={g}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push(`/surah/${at.surah}?ayah=${at.ayah}`)
                  }
                >
                  <Glass interactive style={s.chip}>
                    <Text variant="label">{`${SURAHS[at.surah - 1].en} ${at.surah}:${at.ayah}`}</Text>
                  </Glass>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
      <Glass ref={spot("read.by")} style={s.seg}>
        {(["surah", "juz"] as const).map((k) => (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityState={{ selected: by === k }}
            onPress={() => setBy(k)}
            style={[s.segItem, by === k && s.segOn]}
          >
            <Text color={by === k ? "lapis" : "inkSoft"}>
              {k === "surah" ? "Surah" : "Juz"}
            </Text>
          </Pressable>
        ))}
      </Glass>
    </>
  );

  if (by === "juz" && !finding) {
    return (
      <Screen tab>
        <Breath />
        {topBar}
        {findBar}
        <FlatList
          data={juzRows}
          keyExtractor={(x) => String(x.juz)}
          ListHeaderComponent={header}
          ItemSeparatorComponent={() => <View style={s.gapRow} />}
          contentContainerStyle={{ paddingBottom: space(12) }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Juz ${item.juz}`}
              onPress={() =>
                router.push(`/surah/${item.surah}?ayah=${item.ayah}`)
              }
            >
              <Glass interactive style={s.row}>
                <View style={s.num}>
                  <Text variant="label" color="inkSoft">
                    {String(item.juz)}
                  </Text>
                </View>
                <View style={s.names}>
                  <Text>{`Juz ${item.juz}`}</Text>
                  <Text
                    variant="label"
                    color="inkSoft"
                  >{`From ${SURAHS[item.surah - 1].en} ${item.surah}:${item.ayah}`}</Text>
                </View>
                <Text selectable={false} style={s.ar}>
                  {SURAHS[item.surah - 1].ar}
                </Text>
              </Glass>
            </Pressable>
          )}
        />
        {marksSheet}
      </Screen>
    );
  }

  return (
    <Screen tab>
      <Breath />
      {topBar}
      {findBar}
      <FlatList
        data={finding ? found : SURAHS}
        keyExtractor={(x) => String(x.n)}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={Keyboard.dismiss}
        ItemSeparatorComponent={() => <View style={s.gapRow} />}
        contentContainerStyle={{ paddingBottom: space(12) }}
        showsVerticalScrollIndicator={false}
        initialNumToRender={16}
        renderItem={({ item }) => {
          const f = fractions[item.n - 1];
          return (
            <Pressable
              ref={item.n === 1 ? spot("read.row") : undefined}
              accessibilityRole="button"
              accessibilityLabel={`${item.en}, ${item.ayahs} ayahs`}
              onPress={() => router.push(`/surah/${item.n}`)}
            >
              <Glass interactive style={s.row}>
                <View style={s.num}>
                  <Text variant="label" color="inkSoft">
                    {String(item.n)}
                  </Text>
                </View>
                <View style={s.names}>
                  <Text>{item.en}</Text>
                  <Text
                    variant="label"
                    color="inkSoft"
                  >{`${item.meaning}, ${item.ayahs} ayahs`}</Text>
                </View>
                <View style={s.right}>
                  <Text selectable={false} style={s.ar}>
                    {item.ar}
                  </Text>
                  {f.m > 0 || f.u > 0 ? (
                    <View style={s.bars}>
                      <Bar fraction={f.m} color={theme.colors.saffron} />
                      <Bar fraction={f.u} color={theme.colors.verdigris} />
                    </View>
                  ) : null}
                </View>
              </Glass>
            </Pressable>
          );
        }}
      />
      {marksSheet}
    </Screen>
  );
}
