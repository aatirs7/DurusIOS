import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, FlatList, Pressable, ScrollView, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { AyahCard } from "@/components/AyahCard";
import { BackBar } from "@/components/BackBar";
import { BookmarkGlyph } from "@/components/BookmarkGlyph";
import { Breath } from "@/components/Breath";
import { Glass } from "@/components/Glass";
import { Screen } from "@/components/Screen";
import { ShareSheet } from "@/components/ShareSheet";
import { Text } from "@/components/Text";
import { TextField } from "@/components/TextField";
import { haptics } from "@/lib/haptics";
import { bookmarksNewestFirst, collectionName, collectionsInOrder, collectionsOf } from "@/quran/bookmarks";
import { COLLECTION_NAME_MAX } from "@/quran/progressMerge";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, refOf } from "@/quran/text";
import { usePrefs } from "@/state/prefs";
import { space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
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

  Made fuller (owner, 18 Dec, on seeing the first one: "way too rudimentary"):
  the app's ground behind it, collections as a shelf of glass tiles with a
  glimpse of what each holds, glass cards that say when the ayah was saved
  and which collections it is in, Open, Collections and Share under each,
  and, once there are a few, a search and a choice of order.
*/

const DAY = 86_400_000;
/* "Saved today", "Saved 3 days ago", then the date. Null for one from before the times were kept. */
export function savedLine(at: number | undefined, now = Date.now()): string | null {
  if (!at || at <= 0) return null;
  const day = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const d = Math.round((day(now) - day(at)) / DAY);
  if (d <= 0) return "Saved today";
  if (d === 1) return "Saved yesterday";
  if (d < 30) return `Saved ${d} days ago`;
  return `Saved ${new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
}

/* Whether an ayah answers what was typed: a surah's name or number, or a place such as 18:1. */
export function matches(g: number, typed: string): boolean {
  const q = typed.trim().toLowerCase();
  if (!q) return true;
  const at = refOf(g);
  const name = SURAHS[at.surah - 1].en.toLowerCase();
  return name.includes(q) || name.replace(/[^a-z]/g, "").includes(q.replace(/[^a-z]/g, "") || "~") || `${at.surah}:${at.ayah}`.startsWith(q) || String(at.surah) === q;
}

const useStyles = makeStyles((t) => ({
  body: { paddingBottom: space(8) },
  head: { gap: space(2), paddingBottom: space(2) },
  title: { alignItems: "center", gap: 2 },
  picks: { flexDirection: "row", alignItems: "stretch", gap: space(1.25), paddingVertical: 2 },
  tile: { width: 132, borderRadius: 22, paddingVertical: space(1.5), paddingHorizontal: space(1.25), alignItems: "center", justifyContent: "center", gap: 3, overflow: "hidden", flexGrow: 1 },
  ghost: { alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: 1, borderStyle: "dashed", paddingVertical: 9, paddingHorizontal: space(1.75) },
  tileTop: { height: 30, alignItems: "center", justifyContent: "center" },
  tileAr: { fontFamily: FONTS.quran, fontSize: 17, lineHeight: 30, color: t.colors.ink, writingDirection: "rtl", textAlign: "center" },
  pickText: { maxWidth: 112, textAlign: "center" },
  tools: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(1) },
  order: { borderRadius: 999, paddingVertical: 8, paddingHorizontal: space(1.75), overflow: "hidden" },
  links: { flexDirection: "row", justifyContent: "center", gap: space(3) },
  link: { minHeight: 36, justifyContent: "center", paddingHorizontal: space(1) },
  gap: { height: space(1) },
  card: { borderRadius: 26, paddingTop: space(1.75), paddingBottom: space(0.5), alignItems: "stretch", overflow: "hidden" },
  open: { paddingHorizontal: space(5), alignItems: "center", gap: space(0.25) },
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, paddingHorizontal: space(2), paddingTop: space(0.75) },
  chip: { borderRadius: 999, backgroundColor: t.colors.lapisWash, paddingVertical: 4, paddingHorizontal: space(1.25) },
  rule: { height: 1, backgroundColor: t.colors.rule, marginTop: space(1.25), marginHorizontal: space(2) },
  acts: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1), paddingHorizontal: space(1.5), paddingTop: space(1.25), paddingBottom: space(1) },
  act: { minHeight: 40, borderRadius: 999, borderWidth: 1, borderColor: t.colors.lapis, alignItems: "center", justifyContent: "center", paddingVertical: 8, paddingHorizontal: space(1.75) },
  btn: { minHeight: 40, borderRadius: 999, borderWidth: 1, borderColor: t.colors.rule, alignItems: "center", justifyContent: "center", paddingVertical: 8, paddingHorizontal: space(1.75) },
  backAll: { flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 4, minHeight: 36 },
  part: { gap: space(0.75) },
  ar: { fontFamily: FONTS.quran, fontSize: 24, lineHeight: 46, color: t.colors.ink, writingDirection: "rtl", textAlign: "center" },
  mark: { position: "absolute", top: 4, right: 4, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  sets: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1), paddingHorizontal: space(1.5), paddingTop: space(0.5), paddingBottom: space(1) },
  set: { borderRadius: 999, borderWidth: 1, borderColor: t.colors.rule, paddingVertical: 7, paddingHorizontal: space(1.5) },
  setOn: { backgroundColor: t.colors.lapisWash, borderColor: t.colors.lapisWash },
  setText: { maxWidth: 200, textAlign: "center" },
  naming: { gap: space(0.5) },
  inRow: { paddingHorizontal: space(1.5), paddingBottom: space(0.5) },
  empty: { borderRadius: 26, padding: space(3), alignItems: "center", gap: space(1), overflow: "hidden", marginTop: space(1) },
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

  const [find, setFind] = useState("");
  /* The ayah opened to read, over the page (owner, 18 Dec: read one, close it, on to the next, without leaving for the reader). */
  const [reading, setReading] = useState<number | null>(null);
  const [sharing, setSharing] = useState<number | null>(null);
  /* Kept while the sheet slides away. */
  const [shared, setShared] = useState<number | null>(null);
  const [order, setOrder] = useState<"new" | "quran">("new");

  const kept = new Set(bookmarks);
  const was = new Set(seen);
  const all = [...bookmarksNewestFirst(bookmarks, bookmarkAt).filter((g) => !was.has(g)), ...seen];
  const inView = open ? all.filter((g) => open.ayahs.includes(g) || (left[g] ?? []).includes(open.id)) : all;
  const found = inView.filter((g) => matches(g, find));
  const rows = order === "quran" ? [...found].sort((a, b) => a - b) : found;
  /* A search and an order are worth their room only once there is something to look through. */
  const tools = inView.length >= 4 || find !== "";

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

  const ayahsLine = (n: number) => `${n} ${n === 1 ? "ayah" : "ayahs"}`;
  const pick = (label: string, on: boolean, onPress: () => void, hint?: string, top?: React.ReactNode, sub?: string, ghost = false) => (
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
      style={{ flexDirection: "row", alignItems: ghost ? "center" : "stretch" }}
    >
      {ghost ? (
        /* Making one is the quiet choice beside the collections: an outline, see-through, no glass (owner, 18 Dec: the glass tile was too heavy). */
        <View style={[s.ghost, { borderColor: withAlpha(theme.colors.lapis, 0.4) }]}>
          {top}
          <Text variant="label" color="lapis" numberOfLines={1}>
            {label}
          </Text>
        </View>
      ) : (
        <Glass interactive tint={on ? theme.colors.lapisWash : undefined} style={s.tile}>
          <View style={s.tileTop}>{top}</View>
          <Text color={on ? "lapis" : "ink"} numberOfLines={1} style={s.pickText}>
            {label}
          </Text>
          {sub ? (
            <Text variant="label" color="inkSoft" numberOfLines={1} style={s.pickText}>
              {sub}
            </Text>
          ) : null}
        </Glass>
      )}
    </Pressable>
  );
  /* A glimpse of a collection: the opening words of the ayah saved to it last. */
  const glimpse = (ayahs: readonly number[]) => {
    const g = bookmarksNewestFirst(ayahs.filter((a) => kept.has(a)), bookmarkAt)[0];
    return g === undefined ? null : ayahForDisplay(g).split(" ").slice(0, 2).join(" ");
  };

  const count = open ? rows.filter((g) => open.ayahs.includes(g)).length : bookmarks.length;
  const toAll = () => {
    setOpenId(null);
    setNaming(null);
    setPicking(null);
  };
  const openOne = (id: string) => {
    setOpenId(id);
    setNaming(null);
    setPicking(null);
  };
  /*
    Two views, each saying what it is (owner, 18 Dec, on the tiles that
    filtered the list: "idk how to use it"). Home: your collections, named as
    such with a line on what they are for, then every saved ayah. A collection
    opened: a way back, its name, and what can be done with it.
  */
  const header = (
    <View style={s.head}>
      {open ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="All"
          onPress={() => {
            haptics.select();
            toAll();
          }}
          style={s.backAll}
        >
          <Svg width={16} height={16} viewBox="0 0 24 24">
            <Path d="M15 5l-7 7 7 7" stroke={theme.colors.lapis} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
          <Text variant="label" color="lapis">
            All bookmarks
          </Text>
        </Pressable>
      ) : null}
      <View style={s.title}>
        {open ? (
          <Text bare variant="eyebrow" color="inkSoft" style={{ textAlign: "center" }}>
            Collection
          </Text>
        ) : null}
        <Text variant="pageTitle" numberOfLines={2} style={{ textAlign: "center" }}>
          {open ? open.name : "Bookmarks"}
        </Text>
        <Text bare variant="label" color="inkSoft" style={{ textAlign: "center" }}>
          {`${ayahsLine(count)}${open ? ` in ${open.name}` : ""}`}
        </Text>
      </View>
      {open ? null : (
        <View style={s.part}>
          <Text bare variant="eyebrow" color="inkSoft" style={{ textAlign: "center" }}>
            Collections
          </Text>
          <Text bare variant="label" color="inkSoft" style={{ textAlign: "center" }}>
            {collections.length === 0 ? "Folders for your saved ayahs, like Duas or Friday reading. Make one, then add ayahs to it." : "Tap a collection to open it."}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.picks, collections.length === 0 && { flexGrow: 1, justifyContent: "center" }]}>
            {collections.map((c) => (
              <View key={c.id}>
                {pick(
                  c.name,
                  false,
                  () => openOne(c.id),
                  "Opens this collection",
                  glimpse(c.ayahs) ? (
                    <Text selectable={false} numberOfLines={1} style={s.tileAr}>
                      {glimpse(c.ayahs)}
                    </Text>
                  ) : (
                    <BookmarkGlyph color={theme.colors.inkFaint} filled={false} />
                  ),
                  ayahsLine(c.ayahs.filter((a) => kept.has(a)).length),
                )}
              </View>
            ))}
            {pick(
              "New collection",
              false,
              () => setNaming({ kind: "new", ayah: null }),
              "Names a new collection",
              <Svg width={16} height={16} viewBox="0 0 24 24">
                <Path d="M12 5v14M5 12h14" stroke={theme.colors.lapis} strokeWidth={2} strokeLinecap="round" />
              </Svg>,
              undefined,
              true,
            )}
          </ScrollView>
        </View>
      )}
      {naming && (naming.kind === "rename" || naming.ayah === null) ? (
        <NameField
          key={naming.kind === "rename" ? naming.id : "new"}
          start={naming.kind === "rename" ? (collections.find((c) => c.id === naming.id)?.name ?? "") : ""}
          onSave={saveName}
          onCancel={() => setNaming(null)}
        />
      ) : open ? (
        <View style={s.links}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Rename ${open.name}`} onPress={() => setNaming({ kind: "rename", id: open.id })} style={s.btn}>
            <Text variant="label" color="lapis">
              Rename
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${open.name}`} onPress={askDelete} style={s.btn}>
            <Text variant="label" color="clay">
              Delete collection
            </Text>
          </Pressable>
        </View>
      ) : null}
      {tools ? (
        <View style={{ gap: space(1) }}>
          <TextField centered value={find} onChangeText={setFind} placeholder="Find a surah, or 18:10" accessibilityLabel="Find a bookmark" autoCapitalize="none" returnKeyType="search" />
          <View style={s.tools}>
            {(["new", "quran"] as const).map((o) => (
              <Pressable
                key={o}
                accessibilityRole="button"
                accessibilityLabel={o === "new" ? "Newest first" : "In Quran order"}
                accessibilityState={{ selected: order === o }}
                onPress={() => {
                  haptics.select();
                  setOrder(o);
                }}
              >
                <Glass interactive tint={order === o ? theme.colors.lapisWash : undefined} style={s.order}>
                  <Text variant="label" color={order === o ? "lapis" : "inkSoft"}>
                    {o === "new" ? "Newest first" : "In Quran order"}
                  </Text>
                </Glass>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {open || bookmarks.length === 0 ? null : (
        <View style={s.part}>
          <Text bare variant="eyebrow" color="inkSoft" style={{ textAlign: "center" }}>
            Saved ayahs
          </Text>
          <Text bare variant="label" color="inkSoft" style={{ textAlign: "center" }}>
            Tap an ayah to read it here with its translation. The buttons under it file it, share it, or take you to its surah.
          </Text>
        </View>
      )}
    </View>
  );

  /* Share opens the same sheet as the reader's, where the look of what is shared is chosen (owner, 18 Dec). */
  const share = (g: number) => {
    haptics.select();
    setShared(g);
    setSharing(g);
  };
  const lastShare = shared === null ? null : refOf(shared);

  return (
    <Screen>
      <Breath words="page" />
      <BackBar fallback="/read" />
      <FlatList
        data={rows}
        keyExtractor={(g) => String(g)}
        extraData={[bookmarks, stored, open, picking, naming, left, order, find]}
        contentContainerStyle={s.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        initialNumToRender={8}
        ItemSeparatorComponent={() => <View style={s.gap} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <Glass style={s.empty}>
            <BookmarkGlyph color={theme.colors.lapis} filled={false} />
            <Text style={{ textAlign: "center", fontSize: 18, lineHeight: 25 }}>{find ? "Nothing matches" : open ? "Nothing in this collection yet" : "No bookmarks yet"}</Text>
            <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
              {find
                ? "Try a surah's name, or a place such as 18:10."
                : open
                  ? "Go back to All bookmarks and tap Add to collection under an ayah."
                  : "While reading, tap the bookmark under an ayah, or hold the ayah and tap the bookmark. It is kept here."}
            </Text>
          </Glass>
        }
        renderItem={({ item: g }) => {
          const at = refOf(g);
          const place = `${SURAHS[at.surah - 1].en} ${at.surah}:${at.ayah}`;
          const isKept = kept.has(g);
          const here = isKept && (!open || open.ayahs.includes(g));
          const mine = collections.filter((c) => c.ayahs.includes(g));
          const namingHere = naming?.kind === "new" && naming.ayah === g;
          const saved = savedLine(bookmarkAt?.[g]);
          return (
            <Glass style={s.card}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={place}
                accessibilityHint="Opens this ayah to read, with its translation"
                onPress={() => {
                  haptics.select();
                  setReading(g);
                }}
                style={({ pressed }) => [s.open, { opacity: pressed ? 0.7 : here ? 1 : 0.5 }]}
              >
                <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
                  {place}
                </Text>
                {saved ? (
                  <Text variant="label" color="inkFaint" style={{ textAlign: "center" }}>
                    {saved}
                  </Text>
                ) : null}
                <Text selectable={false} numberOfLines={4} style={s.ar}>
                  {ayahForDisplay(g)}
                </Text>
              </Pressable>
              {mine.length > 0 ? (
                <View style={s.chips}>
                  {mine.map((c) => (
                    <View key={c.id} style={s.chip}>
                      <Text variant="label" color="lapis" numberOfLines={1} style={s.setText}>
                        {c.name}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <View style={s.rule} />
              <View style={s.acts}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Open ${place} in the reader`} onPress={() => router.push(`/surah/${at.surah}?ayah=${at.ayah}`)} style={s.act}>
                  <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
                    Go to surah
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
                  style={s.act}
                >
                  <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
                    {picking === g ? "Done" : mine.length > 0 ? "Change collections" : "Add to collection"}
                  </Text>
                </Pressable>
              ) : null}
                <Pressable accessibilityRole="button" accessibilityLabel={`Share ${place}`} onPress={() => share(g)} style={s.act}>
                  <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
                    Share
                  </Text>
                </Pressable>
              </View>
              {isKept && picking === g ? (
                <Text variant="label" color="inkSoft" style={{ textAlign: "center", paddingTop: space(1), paddingHorizontal: space(2) }}>
                  {collections.length === 0 ? "You have no collections yet. Make the first one:" : "Tap a collection to put this ayah in it, or take it out."}
                </Text>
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
            </Glass>
          );
        }}
      />
      <AyahCard g={reading} onClose={() => setReading(null)} />
      {lastShare ? <ShareSheet visible={sharing !== null} onClose={() => setSharing(null)} surah={lastShare.surah} from={lastShare.ayah} /> : null}
    </Screen>
  );
}
