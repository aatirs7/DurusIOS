import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, FlatList, Pressable, ScrollView, View } from "react-native";

import { BackBar } from "@/components/BackBar";
import { BookmarkGlyph } from "@/components/BookmarkGlyph";
import { Glass } from "@/components/Glass";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { TextField } from "@/components/TextField";
import { haptics } from "@/lib/haptics";
import { bookmarksNewestFirst, collectionName, collectionsInOrder, collectionsOf } from "@/quran/bookmarks";
import { COLLECTION_NAME_MAX } from "@/quran/progressMerge";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, refOf } from "@/quran/text";
import { usePrefs } from "@/state/prefs";
import { space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Bookmarks, as a page of their own (owner, 18 Dec: "bookmarks needs to be
  its own page ... you should be able to make like collections, label the
  collections ... browse all"). It replaced a half sheet.

  The row of names at the top picks what is listed: All, or one collection.
  Each ayah is a card with its place and its Arabic; a tap opens the reader
  there. The mark in its corner is the reader's bookmark and works the same
  way. The line under the Arabic names the collections the ayah is in; a tap
  on it lays the collections out to put the ayah in or take it out.

  Nothing leaves the list while the page is open. A bookmark let go, or an
  ayah taken out of the collection being browsed, stays in its place and
  fades, so a slip of the finger is one more tap to put right. Putting a
  bookmark back also puts it back in the collections it was in when it went.

  Arabic only: the Quran text is in the app, and a translation would have to
  be fetched for each one.
*/

const useStyles = makeStyles((t) => ({
  body: { paddingBottom: space(8) },
  head: { gap: space(2), paddingBottom: space(2) },
  title: { alignItems: "center", gap: 2 },
  picks: { flexDirection: "row", alignItems: "center", gap: space(1), paddingVertical: 2 },
  pick: { borderRadius: 999, paddingVertical: 8, paddingHorizontal: space(1.75), overflow: "hidden" },
  pickText: { maxWidth: 220, textAlign: "center" },
  links: { flexDirection: "row", justifyContent: "center", gap: space(3) },
  link: { minHeight: 36, justifyContent: "center", paddingHorizontal: space(1) },
  gap: { height: space(1) },
  card: { borderRadius: 22, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.rule, paddingVertical: space(1), alignItems: "stretch" },
  open: { paddingTop: space(0.75), paddingHorizontal: space(5), alignItems: "center", gap: space(0.25) },
  ar: { fontFamily: FONTS.quran, fontSize: 22, lineHeight: 42, color: t.colors.ink, writingDirection: "rtl", textAlign: "center" },
  mark: { position: "absolute", top: 0, right: 0, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  into: { minHeight: 36, alignItems: "center", justifyContent: "center", paddingHorizontal: space(2) },
  sets: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1), paddingHorizontal: space(1.5), paddingTop: space(0.5), paddingBottom: space(1) },
  set: { borderRadius: 999, borderWidth: 1, borderColor: t.colors.rule, paddingVertical: 7, paddingHorizontal: space(1.5) },
  setOn: { backgroundColor: t.colors.lapisWash, borderColor: t.colors.lapisWash },
  setText: { maxWidth: 200, textAlign: "center" },
  naming: { gap: space(0.5) },
  inRow: { paddingHorizontal: space(1.5), paddingBottom: space(0.5) },
  empty: { textAlign: "center", paddingTop: space(2), paddingHorizontal: space(1) },
}));

/* What is being named: a new collection (with this ayah put in it, if one asked), or one being renamed. */
type Naming = { kind: "new"; ayah: number | null } | { kind: "rename"; id: string };

/* The one field a collection is named in. It holds what is typed itself, so typing redraws nothing else. */
function NameField({ start, onSave, onCancel }: { start: string; onSave: (name: string) => void; onCancel: () => void }) {
  const s = useStyles();
  const [draft, setDraft] = useState(start);
  const ok = collectionName(draft).length > 0;
  const save = () => {
    if (ok) onSave(draft);
  };
  return (
    <View style={s.naming}>
      <TextField
        centered
        autoFocus
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={save}
        placeholder="Collection name"
        accessibilityLabel="Collection name"
        maxLength={COLLECTION_NAME_MAX}
        returnKeyType="done"
        autoCapitalize="sentences"
      />
      <View style={s.links}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onCancel} style={s.link}>
          <Text color="inkSoft">Cancel</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Save" accessibilityState={{ disabled: !ok }} disabled={!ok} onPress={save} style={s.link}>
          <Text color={ok ? "lapis" : "inkFaint"}>Save</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function Bookmarks() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const bookmarks = usePrefs((st) => st.bookmarks) ?? [];
  const bookmarkAt = usePrefs((st) => st.bookmarkAt);
  const stored = usePrefs((st) => st.bookmarkCollections);
  const toggleBookmark = usePrefs((st) => st.toggleBookmark);
  const createCollection = usePrefs((st) => st.createCollection);
  const renameCollection = usePrefs((st) => st.renameCollection);
  const deleteCollection = usePrefs((st) => st.deleteCollection);
  const setInCollection = usePrefs((st) => st.setInCollection);
  const collections = collectionsInOrder(stored);

  /* The collection being browsed; null is All. One deleted elsewhere falls back to All. */
  const [openId, setOpenId] = useState<string | null>(null);
  const open = collections.find((c) => c.id === openId) ?? null;
  const [naming, setNaming] = useState<Naming | null>(null);
  /* The ayah whose collections are laid out. */
  const [picking, setPicking] = useState<number | null>(null);
  /* What the page opened with, so a card whose mark is let go keeps its place until the page is left. */
  const [seen] = useState<number[]>(() => {
    const st = usePrefs.getState();
    return bookmarksNewestFirst(st.bookmarks ?? [], st.bookmarkAt ?? {});
  });
  /* Per ayah, the collections it left while the page was open: its card stays in them, faded, and a bookmark put back returns to them. */
  const [left, setLeft] = useState<Record<number, string[]>>({});
  /* Per ayah, the collections it was in when its bookmark was let go: only those come back with it, not one it was taken out of on purpose. */
  const [back, setBack] = useState<Record<number, string[]>>({});

  const kept = new Set(bookmarks);
  const was = new Set(seen);
  const all = [...bookmarksNewestFirst(bookmarks, bookmarkAt).filter((g) => !was.has(g)), ...seen];
  const rows = open ? all.filter((g) => open.ayahs.includes(g) || (left[g] ?? []).includes(open.id)) : all;

  const toggle = (g: number) => {
    haptics.select();
    if (kept.has(g)) {
      const ids = collectionsOf(collections, g);
      if (ids.length > 0) setLeft((l) => ({ ...l, [g]: [...new Set([...(l[g] ?? []), ...ids])] }));
      setBack((b) => ({ ...b, [g]: ids }));
      if (picking === g) setPicking(null);
      toggleBookmark(g);
      return;
    }
    toggleBookmark(g);
    const ids = back[g] ?? [];
    for (const id of ids) setInCollection(id, g, true);
    setLeft((l) => ({ ...l, [g]: (l[g] ?? []).filter((id) => !ids.includes(id)) }));
    setBack((b) => ({ ...b, [g]: [] }));
  };

  const put = (id: string, g: number, on: boolean) => {
    haptics.select();
    setInCollection(id, g, on);
    setLeft((l) => ({ ...l, [g]: on ? (l[g] ?? []).filter((x) => x !== id) : [...new Set([...(l[g] ?? []), id])] }));
  };

  const saveName = (name: string) => {
    if (!naming) return;
    if (naming.kind === "rename") renameCollection(naming.id, name);
    else {
      const id = createCollection(name, naming.ayah === null ? [] : [naming.ayah]);
      /* Made from the row of names: open it. Made for an ayah: stay where the ayah is. */
      if (id && naming.ayah === null) setOpenId(id);
    }
    setNaming(null);
  };

  const askDelete = () => {
    if (!open) return;
    Alert.alert(`Delete ${open.name}?`, "The ayahs in it stay bookmarked.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteCollection(open.id);
          setOpenId(null);
          setNaming(null);
        },
      },
    ]);
  };

  const pick = (label: string, on: boolean, onPress: () => void, hint?: string) => (
    <Pressable
      key={label + (hint ?? "")}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ selected: on }}
      onPress={() => {
        haptics.select();
        onPress();
      }}
    >
      <Glass interactive tint={on ? theme.colors.lapisWash : undefined} style={s.pick}>
        <Text variant="label" color={on ? "lapis" : "inkSoft"} numberOfLines={1} style={s.pickText}>
          {label}
        </Text>
      </Glass>
    </Pressable>
  );

  const count = open ? rows.filter((g) => open.ayahs.includes(g)).length : bookmarks.length;
  const header = (
    <View style={s.head}>
      <View style={s.title}>
        <Text variant="pageTitle" style={{ textAlign: "center" }}>
          Bookmarks
        </Text>
        <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
          {`${count} ${count === 1 ? "ayah" : "ayahs"}${open ? ` in ${open.name}` : ""}`}
        </Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.picks}>
        {pick("All", open === null, () => {
          setOpenId(null);
          setNaming(null);
          setPicking(null);
        })}
        {collections.map((c) => (
          <View key={c.id}>
            {pick(c.name, open?.id === c.id, () => {
              setOpenId(c.id);
              setNaming(null);
              setPicking(null);
            })}
          </View>
        ))}
        {pick("New collection", false, () => setNaming({ kind: "new", ayah: null }), "Names a new collection")}
      </ScrollView>
      {naming && (naming.kind === "rename" || naming.ayah === null) ? (
        <NameField
          key={naming.kind === "rename" ? naming.id : "new"}
          start={naming.kind === "rename" ? (collections.find((c) => c.id === naming.id)?.name ?? "") : ""}
          onSave={saveName}
          onCancel={() => setNaming(null)}
        />
      ) : open ? (
        <View style={s.links}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Rename ${open.name}`} onPress={() => setNaming({ kind: "rename", id: open.id })} style={s.link}>
            <Text variant="label" color="lapis">
              Rename
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${open.name}`} onPress={askDelete} style={s.link}>
            <Text variant="label" color="lapis">
              Delete
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  return (
    <Screen>
      <BackBar fallback="/read" />
      <FlatList
        data={rows}
        keyExtractor={(g) => String(g)}
        extraData={[bookmarks, stored, open, picking, naming, left]}
        contentContainerStyle={s.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        initialNumToRender={8}
        ItemSeparatorComponent={() => <View style={s.gap} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <Text color="inkSoft" style={s.empty}>
            {open ? "Nothing in this collection yet. In All, tap Add to collection under an ayah." : "While reading, tap the bookmark under an ayah, or hold the ayah and tap the bookmark. It is kept here."}
          </Text>
        }
        renderItem={({ item: g }) => {
          const at = refOf(g);
          const place = `${SURAHS[at.surah - 1].en} ${at.surah}:${at.ayah}`;
          const isKept = kept.has(g);
          const here = isKept && (!open || open.ayahs.includes(g));
          const mine = collections.filter((c) => c.ayahs.includes(g));
          const namingHere = naming?.kind === "new" && naming.ayah === g;
          return (
            <View style={s.card}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={place}
                accessibilityHint="Opens the reader at this ayah"
                onPress={() => router.push(`/surah/${at.surah}?ayah=${at.ayah}`)}
                style={({ pressed }) => [s.open, { opacity: pressed ? 0.7 : here ? 1 : 0.5 }]}
              >
                <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                  {place}
                </Text>
                <Text selectable={false} numberOfLines={3} style={s.ar}>
                  {ayahForDisplay(g)}
                </Text>
              </Pressable>
              {isKept ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={mine.length > 0 ? `Collections for ${place}: ${mine.map((c) => c.name).join(", ")}` : `Add ${place} to a collection`}
                  accessibilityState={{ expanded: picking === g }}
                  onPress={() => {
                    haptics.select();
                    setNaming(null);
                    setPicking(picking === g ? null : g);
                  }}
                  style={s.into}
                >
                  <Text variant="label" color="lapis" numberOfLines={2} style={{ textAlign: "center" }}>
                    {mine.length > 0 ? mine.map((c) => c.name).join(", ") : "Add to collection"}
                  </Text>
                </Pressable>
              ) : null}
              {isKept && picking === g ? (
                <View style={s.sets}>
                  {collections.map((c) => {
                    const on = c.ayahs.includes(g);
                    return (
                      <Pressable
                        key={c.id}
                        accessibilityRole="button"
                        accessibilityLabel={on ? `Take out of ${c.name}` : `Add to ${c.name}`}
                        accessibilityState={{ selected: on }}
                        onPress={() => put(c.id, g, !on)}
                        style={[s.set, on && s.setOn]}
                      >
                        <Text variant="label" color={on ? "lapis" : "inkSoft"} numberOfLines={1} style={s.setText}>
                          {c.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                  {namingHere ? null : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="New collection for this ayah"
                      onPress={() => {
                        haptics.select();
                        setNaming({ kind: "new", ayah: g });
                      }}
                      style={s.set}
                    >
                      <Text variant="label" color="lapis" style={s.setText}>
                        New collection
                      </Text>
                    </Pressable>
                  )}
                </View>
              ) : null}
              {isKept && picking === g && namingHere ? (
                <View style={s.inRow}>
                  <NameField start="" onSave={saveName} onCancel={() => setNaming(null)} />
                </View>
              ) : null}
              <Pressable accessibilityRole="button" accessibilityLabel={isKept ? `Remove bookmark, ${place}` : `Bookmark ${place}`} hitSlop={4} onPress={() => toggle(g)} style={s.mark}>
                <BookmarkGlyph color={theme.colors.lapis} filled={isKept} />
              </Pressable>
            </View>
          );
        }}
      />
    </Screen>
  );
}
