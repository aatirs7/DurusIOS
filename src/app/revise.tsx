import { useRouter } from "expo-router";
import { useMemo } from "react";
import { FlatList, Pressable, View } from "react-native";

import { RECITE_NEEDS } from "@/lib/platformWords";
import { BackBar } from "@/components/BackBar";
import { ReciteModel } from "@/components/ReciteModel";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { SURAHS } from "@/quran/tanzil";
import { canRecite } from "@/recite/native";
import { useStatusMaps } from "@/state/quranStatus";
import { revisePassages, useRevision, type RevisePassage } from "@/state/revision";
import { MARGIN, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Revise: what you have memorized, as passages to recite from memory, the
  ones most due first. Each opens the recite screen with the words hidden.
*/

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: MARGIN, paddingBottom: space(8), gap: space(2) },
  item: { flexDirection: "row", alignItems: "center", gap: space(2), paddingVertical: space(1.75) },
  rule: { height: 1, backgroundColor: t.colors.rule },
  dot: { width: 8, height: 8, borderRadius: 4 },
}));

const DAY = 86_400_000;

function when(p: RevisePassage, now: number): string {
  if (p.last === null || p.due <= now) return "Due today";
  /* Recited today: say so. "Due tomorrow" right after a test read as if it had not counted (owner, 17 Dec). */
  if (new Date(p.last).toDateString() === new Date(now).toDateString()) return "Done today";
  const days = Math.ceil((p.due - now) / DAY);
  return days === 1 ? "Due tomorrow" : `Due in ${days} days`;
}

export default function Revise() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const { memorized } = useStatusMaps();
  const log = useRevision((st) => st.log);
  const passages = useMemo(() => revisePassages(memorized, log), [memorized, log]);
  const now = Date.now();
  const due = passages.filter((p) => p.due <= now).length;

  return (
    <Screen>
      <BackBar fallback="/today" />
      <FlatList
        showsVerticalScrollIndicator={false}
        data={passages}
        keyExtractor={(p) => p.key}
        contentContainerStyle={s.body}
        ItemSeparatorComponent={() => <View style={s.rule} />}
        ListHeaderComponent={
          <View style={{ gap: space(2), paddingBottom: space(1) }}>
            <View style={{ alignItems: "center", gap: 2 }}>
              <Text variant="pageTitle">Revise</Text>
              <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                {passages.length === 0 ? "Recite what you have memorized, from memory." : due > 0 ? `${due} ${due === 1 ? "passage" : "passages"} due` : "Nothing due. Well done."}
              </Text>
            </View>
            {canRecite() ? <ReciteModel /> : <Text color="inkSoft" style={{ textAlign: "center" }}>{RECITE_NEEDS}</Text>}
          </View>
        }
        ListEmptyComponent={
          <Text color="inkSoft" style={{ textAlign: "center", paddingTop: space(2) }}>
            Mark ayahs memorized in the reader, and they come here to revise by reciting them.
          </Text>
        }
        renderItem={({ item: p }) => {
          const x = SURAHS[p.surah - 1];
          const isDue = p.due <= now;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${x.en}, ayahs ${p.from} to ${p.to}. ${when(p, now)}`}
              onPress={() => router.push(`/recite?surah=${p.surah}&from=${p.from}&to=${p.to}`)}
              style={s.item}
            >
              <View style={[s.dot, { backgroundColor: isDue ? theme.colors.saffron : "transparent" }]} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text>{x.en}</Text>
                <Text variant="label" color="inkSoft">{p.from === p.to ? `Ayah ${p.from}` : `Ayahs ${p.from} to ${p.to}`}</Text>
              </View>
              <Text variant="label" color={isDue ? "lapis" : "inkFaint"}>
                {when(p, now)}
              </Text>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}
