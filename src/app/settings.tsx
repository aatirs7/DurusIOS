import { useAuth, useUser } from "@clerk/clerk-expo";
import { BlurView } from "expo-blur";
import { studioOpen } from "@/widgets/sync";
import { useRouter, type Href } from "expo-router";
import { Fragment, useRef, useState, type ComponentType, type ReactNode } from "react";
import { LayoutAnimation, Pressable, ScrollView, TextInput, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { Switch } from "@/components/Switch";
import { Text } from "@/components/Text";
import { haptics, setHapticsEnabled } from "@/lib/haptics";
import { ThemeCards } from "@/onboarding/ThemePick";
import { canLocate } from "@/prayer/location";
import { db } from "@/data/client";
import { highestBookLesson } from "@/data/drills";
import { lessonLabel } from "@/engine/books";
import { GiftLinks } from "@/gift/GiftHost";
import { PrivateLooks, plainLook } from "@/scenes/PrivateLooks";
import { findSettings } from "@/settings/find";
import { reciterName } from "@/quran/reciters";
import AccountSettings from "@/app/settings/account";
import HelpSettings from "@/app/settings/help";
import LearningSettings from "@/app/settings/learning";
import OfflineSettings from "@/app/settings/offline";
import PrayerTimesSettings from "@/app/settings/prayer";
import RemindersSettings from "@/app/settings/reminders";
import { Embedded, SettingsPage, useSettingsConfig, useSwitchColors } from "@/settings/kit";
import { useExtras } from "@/state/extras";
import { usePrayer } from "@/state/prayer";
import { usePrefs } from "@/state/prefs";
import { useThemeChoice } from "@/state/theme";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { PRIVATE_NAMES, isPrivateKey, withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

const useStyles = makeStyles((t) => ({
  me: { flexDirection: "row", alignItems: "center", gap: space(2) },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: t.colors.lapisWash,
    borderWidth: 1,
    borderColor: withAlpha(t.colors.lapis, 0.18),
    alignItems: "center",
    justifyContent: "center",
  },
  initial: { fontFamily: FONTS.uiMedium, fontSize: 26, lineHeight: 30, color: t.colors.lapis },
  who: { flex: 1, gap: 2 },
  name: { fontFamily: FONTS.uiMedium, fontSize: 26, lineHeight: 32, color: t.colors.ink, paddingVertical: 0 },
  signIn: { height: 36, borderRadius: RADIUS.pill, paddingHorizontal: space(2), alignItems: "center", justifyContent: "center", overflow: "hidden" },

  looks: { gap: space(1.5) },

  card: { borderRadius: 24, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: space(1.75), paddingVertical: space(1), paddingHorizontal: space(2.25) },
  glyph: { width: 26, alignItems: "center" },
  texts: { flex: 1, gap: 1 },
  label: { fontFamily: FONTS.uiMedium, fontSize: 16, lineHeight: 22, color: t.colors.ink },
  rule: { height: 1, backgroundColor: t.colors.rule, marginLeft: space(2.25) + 26 + space(1.75) },
  find: { height: 46, borderRadius: 23, flexDirection: "row", alignItems: "center", gap: space(1), paddingHorizontal: space(2), overflow: "hidden" },
  findInput: { flex: 1, fontFamily: FONTS.uiRegular, fontSize: 16, color: t.colors.ink, paddingVertical: 0 },
  panel: { borderRadius: 26, borderWidth: 1, padding: 3, overflow: "hidden" },
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  panelBody: { paddingHorizontal: space(1), paddingBottom: space(1) },
  list: { gap: space(1) },
  line: { flexDirection: "row", alignItems: "center", gap: space(1.75), minHeight: 52, paddingHorizontal: space(2.25) },
  value: { flexShrink: 1, textAlign: "right" },
}));

/* Flat line glyphs, drawn like the gear and the moon in the top bar. */
type GlyphName = "book" | "bell" | "sunrise" | "phone" | "person" | "info" | "down" | "pin" | "grid" | "tap" | "calm" | "palette";
function Glyph({ name, color, size = 22 }: { name: GlyphName; color: string; size?: number }) {
  const p = { stroke: color, strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === "book" ? (
        <>
          <Path d="M12 6.5C10.5 5.3 8.2 4.8 4 5v13c4.2-.2 6.5.3 8 1.5 1.5-1.2 3.8-1.7 8-1.5V5c-4.2-.2-6.5.3-8 1.5z" {...p} />
          <Path d="M12 6.5v13" {...p} />
        </>
      ) : name === "down" ? (
        <>
          <Path d="M12 4v10M7.5 10.5L12 15l4.5-4.5" {...p} />
          <Path d="M5 19.5h14" {...p} />
        </>
      ) : name === "pin" ? (
        <>
          <Path d="M12 20.5c4-4.3 6-7.4 6-10a6 6 0 10-12 0c0 2.6 2 5.7 6 10z" {...p} />
          <Circle cx={12} cy={10.5} r={2.2} {...p} />
        </>
      ) : name === "grid" ? (
        <>
          <Rect x={4} y={4} width={16} height={7} rx={2} {...p} />
          <Rect x={4} y={14} width={6.5} height={6} rx={2} {...p} />
          <Rect x={13.5} y={14} width={6.5} height={6} rx={2} {...p} />
        </>
      ) : name === "tap" ? (
        <>
          <Circle cx={12} cy={12} r={2.5} {...p} />
          <Path d="M7.5 7.5a6.4 6.4 0 000 9M16.5 7.5a6.4 6.4 0 010 9M4.6 4.6a10.4 10.4 0 000 14.8M19.4 4.6a10.4 10.4 0 010 14.8" {...p} />
        </>
      ) : name === "palette" ? (
        <>
          <Path d="M12 3.5a8.5 8.5 0 100 17c1.4 0 2-.9 2-1.8 0-1.300-.9-1.500-.9-2.600 0-.9.700-1.600 1.700-1.600H17a3.500 3.500 0 003.500-3.500c0-4.200-3.800-7.500-8.500-7.500z" {...p} />
          <Circle cx={8} cy={11} r={0.5} {...p} />
          <Circle cx={11} cy={7.7} r={0.5} {...p} />
          <Circle cx={15.300} cy={8.500} r={0.5} {...p} />
        </>
      ) : name === "calm" ? (
        <>
          <Path d="M3 9c3-3 6-3 9 0s6 3 9 0" {...p} />
          <Path d="M3 15.5h18" {...p} />
        </>
      ) : name === "bell" ? (
        <>
          <Path d="M6 16v-5a6 6 0 1112 0v5l1.5 2h-15L6 16z" {...p} />
          <Path d="M10 20.5a2 2 0 004 0" {...p} />
        </>
      ) : name === "sunrise" ? (
        <>
          <Path d="M3 19h18" {...p} />
          <Path d="M7 19a5 5 0 0110 0" {...p} />
          <Path d="M12 8v3M5.6 11.6l1.4 1.4M18.4 11.6L17 13" {...p} />
        </>
      ) : name === "phone" ? (
        <>
          <Rect x={7} y={3} width={10} height={18} rx={2.5} {...p} />
          <Path d="M11 18h2" {...p} />
        </>
      ) : name === "person" ? (
        <>
          <Circle cx={12} cy={8.5} r={3.5} {...p} />
          <Path d="M5 19.5c1.2-3.3 4-5 7-5s5.8 1.7 7 5" {...p} />
        </>
      ) : (
        <>
          <Circle cx={12} cy={12} r={9} {...p} />
          <Path d="M12 11v5" {...p} />
          <Circle cx={12} cy={7.8} r={0.4} {...p} />
        </>
      )}
    </Svg>
  );
}

function Chevron({ color }: { color: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24">
      <Path d="M9 6l6 6-6 6" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

type Row = { glyph?: GlyphName; label: string; hint: string; href: Href };

/*
  One line of the hub (owner, 28 Dec: "my settings are extremely cluttered
  and confusing"). A name, and at most its present value on the right: no
  second line of small print. With a Body it opens in place under its line
  (owner, 18 Dec: "make it like drop down"), one at a time; without one it
  goes to its page; `on` makes it a switch.
*/
type Item = {
  glyph: GlyphName;
  label: string;
  value?: string;
  href?: Href;
  Body?: ComponentType;
  on?: boolean;
  onSwitch?: (on: boolean) => void;
};

/* An account's own looks, and under them the way back to its gift. */
function OwnLooks() {
  return (
    <View style={{ gap: space(1.5), paddingVertical: space(1.5) }}>
      <PrivateLooks />
      <GiftLinks />
    </View>
  );
}

function Line({ item, open = false, onPress }: { item: Item; open?: boolean; onPress: () => void }) {
  const s = useStyles();
  const theme = useTheme();
  const sw = useSwitchColors();
  const face = (
    <>
      <View style={s.glyph}>
        <Glyph name={item.glyph} color={theme.colors.lapis} />
      </View>
      <Text style={[s.label, { flexGrow: 1, flexShrink: item.onSwitch ? 1 : 0 }]}>{item.label}</Text>
    </>
  );
  if (item.onSwitch)
    return (
      <View style={s.line}>
        {face}
        <Switch
          value={item.on}
          onValueChange={(on) => {
            haptics.select();
            item.onSwitch!(on);
          }}
          trackColor={sw}
          accessibilityLabel={item.label}
        />
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityValue={item.value ? { text: item.value } : undefined}
      accessibilityState={item.Body ? { expanded: open } : undefined}
      onPress={onPress}
      style={({ pressed }) => [s.line, pressed && { backgroundColor: withAlpha(theme.colors.lapis, 0.08) }]}
    >
      {face}
      {item.value ? (
        <Text variant="label" color="inkSoft" numberOfLines={1} style={s.value}>
          {item.value}
        </Text>
      ) : null}
      {item.Body ? (
        <Svg width={14} height={14} viewBox="0 0 24 24">
          <Path d={open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} stroke={open ? theme.colors.lapis : theme.colors.inkFaint} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      ) : (
        <Chevron color={theme.colors.inkFaint} />
      )}
    </Pressable>
  );
}

/*
  One card of lines. While a section is open the card parts around it: the
  lines before, the open line with what it holds on one tinted panel, and the
  lines after. The panel is a plain blurred view, never glass, because the
  line and the groups inside it are the glass.
*/
function List({ items, openAt, onToggle, onOpenY }: { items: Item[]; openAt: string | null; onToggle: (href: string) => void; onOpenY: (y: number) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const top = useRef(0);
  const at = items.findIndex((x) => x.Body && x.href === openAt);
  const press = (x: Item) => {
    if (x.Body) return onToggle(String(x.href));
    haptics.select();
    router.push(x.href!);
  };
  const card = (some: Item[]) =>
    some.length ? (
      <Glass style={s.card}>
        {some.map((x, i) => (
          <Fragment key={x.label}>
            {i > 0 ? <View style={s.rule} /> : null}
            <Line item={x} onPress={() => press(x)} />
          </Fragment>
        ))}
      </Glass>
    ) : null;
  const open = at < 0 ? null : items[at];
  const Body = open?.Body;
  return (
    <View style={s.list} onLayout={(e) => (top.current = e.nativeEvent.layout.y)}>
      {card(open ? items.slice(0, at) : items)}
      {open && Body ? (
        <View onLayout={(e) => onOpenY(top.current + e.nativeEvent.layout.y)} style={[s.panel, { borderColor: withAlpha(theme.colors.lapis, 0.28) }]}>
          <BlurView pointerEvents="none" intensity={38} tint={theme.dark ? "dark" : "light"} style={s.fill} />
          <View pointerEvents="none" style={[s.fill, { backgroundColor: withAlpha(theme.colors.lapis, 0.07) }]} />
          <Glass tint={theme.colors.lapisWash} style={s.card}>
            <Line item={open} open onPress={() => press(open)} />
          </Glass>
          <View style={s.panelBody}>
            <Embedded.Provider value>
              <Body />
            </Embedded.Provider>
          </View>
        </View>
      ) : null}
      {open ? card(items.slice(at + 1)) : null}
    </View>
  );
}

/* A card of rows on glass: glyph, name, a line of what is inside, a chevron. A tap you can feel. */
function RowCard({ rows, onPick }: { rows: Row[]; onPick?: (r: Row) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const children: ReactNode[] = rows.map((r, i) => (
    <Fragment key={r.label}>
      {i > 0 ? <View style={s.rule} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={r.label}
        accessibilityHint={r.hint}
        onPress={() => {
          haptics.select();
          if (onPick) onPick(r);
          else router.push(r.href);
        }}
        style={({ pressed }) => [s.row, pressed && { backgroundColor: withAlpha(theme.colors.lapis, 0.08) }]}
      >
        {r.glyph ? (
          <View style={s.glyph}>
            <Glyph name={r.glyph} color={theme.colors.lapis} />
          </View>
        ) : null}
        <View style={s.texts}>
          <Text style={s.label}>{r.label}</Text>
          <Text variant="label" color="inkSoft" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {r.hint}
          </Text>
        </View>
        <Chevron color={theme.colors.inkFaint} />
      </Pressable>
    </Fragment>
  ));
  return <Glass style={s.card}>{children}</Glass>;
}

/*
  Settings, the hub (the owner, 14 Dec 2026: the long page was confusing,
  then the short one looked like a stock list; 28 Dec: cluttered again). One
  screen on the app's own ground: who you are, the looks, then three short
  cards: what Durus does for you, three switches, and you and help. A setting
  has one place only, and only what can be changed is said here.
*/
export default function SettingsHub() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { profileId, config, patch } = useSettingsConfig();
  const themeChoice = useThemeChoice((st) => st.choice);
  const setThemeChoice = useThemeChoice((st) => st.setChoice);
  const name = usePrefs((st) => st.name);
  const setName = usePrefs((st) => st.setName);
  const adhkarReminder = usePrefs((st) => st.adhkarReminder);
  const keepPlace = usePrefs((st) => st.keepPlace) === true;
  const setKeepPlace = usePrefs((st) => st.setKeepPlace);
  const place = usePrayer((st) => st.place);
  const [nameDraft, setNameDraft] = useState(name);
  const [find, setFind] = useState("");
  /* The section open in place, by its page. */
  const [openAt, setOpenAt] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);
  /* Where the open section is. */
  const openY = useRef(0);
  const toggle = (href: string, bring = false) => {
    haptics.select();
    LayoutAnimation.configureNext(LayoutAnimation.create(240, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
    setOpenAt((now) => (now === href && !bring ? null : href));
    /* Once it has been laid out again, bring its row to the top. */
    if (bring) setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, openY.current - space(1)), animated: true }), 320);
  };
  const reciterId = usePrefs((st) => st.reciterId) ?? 7;
  const looks = useExtras((st) => st.looks);
  const { isSignedIn } = useAuth();
  const { user } = useUser();

  if (profileId === null || !config) return null;

  const initial = nameDraft.trim().charAt(0).toUpperCase();
  /* The onboarding cards, smaller: three across with room to lift. */
  const cardW = Math.round((width - 2 * MARGIN) * 0.19);

  const found = findSettings(find);

  const durus: Item[] = [
    { glyph: "down", label: "Reciter and offline", value: reciterName(reciterId).split(" ").pop(), href: "/settings/offline" as Href, Body: OfflineSettings },
    ...(canLocate() ? [{ glyph: "sunrise" as const, label: "Prayer times", value: place?.name ?? "Not set", href: "/settings/prayer" as const, Body: PrayerTimesSettings }] : []),
    { glyph: "bell", label: "Reminders", value: adhkarReminder || config.remindersOn ? "On" : "Off", href: "/settings/reminders", Body: RemindersSettings },
    { glyph: "book", label: "Arabic course", value: lessonLabel(config.currentLesson, highestBookLesson(db)), href: "/settings/learning", Body: LearningSettings },
    /* The widget studio has a row of its own (owner, 19 Dec: "Where do I see widget studio"), straight to it. */
    ...(studioOpen() ? [{ glyph: "grid" as const, label: "Widget studio", href: "/widgets" as Href }] : []),
  ];
  /* An account's own looks, folded into one line (owner, 28 Dec: "I'm seeing like 30 themes, make it cleaner"). Not a page: `looks` only names the section. */
  const own: Item[] = looks.length ? [{ glyph: "palette", label: "Your themes", value: isPrivateKey(theme.key) ? PRIVATE_NAMES[theme.key] : undefined, href: "looks" as Href, Body: OwnLooks }] : [];
  const switches: Item[] = [
    /* On, Durus follows the phone between Light and Dark. */
    { glyph: "phone", label: "Match the phone's light or dark", on: themeChoice === "system", onSwitch: (on) => setThemeChoice(on ? "system" : (plainLook(theme.key) ?? "flower")) },
    /* A friend's ask; owner, 28 Dec: "less hidden". On, there is no time limit (src/lib/place.ts). */
    { glyph: "pin", label: "Open where I left off", on: keepPlace, onSwitch: setKeepPlace },
    {
      glyph: "tap",
      label: "Haptics",
      on: config.hapticsEnabled,
      onSwitch: (hapticsEnabled) => {
        setHapticsEnabled(hapticsEnabled);
        patch({ hapticsEnabled });
      },
    },
    { glyph: "calm", label: "Reduce motion", on: config.reduceMotion, onSwitch: (reduceMotion) => patch({ reduceMotion }) },
  ];
  const you: Item[] = [
    { glyph: "person", label: "Account and backup", value: isSignedIn ? undefined : "Not signed in", href: "/settings/account", Body: AccountSettings },
    { glyph: "info", label: "Help and about", href: "/settings/help", Body: HelpSettings },
  ];

  return (
    <SettingsPage title="Settings" fallback="/today" hub scrollRef={scroll}>
      <View style={s.me}>
        <View style={s.avatar}>
          {initial ? <Text style={s.initial}>{initial}</Text> : <Glyph name="person" color={theme.colors.lapis} size={28} />}
        </View>
        <View style={s.who}>
          <TextInput
            value={nameDraft}
            onChangeText={setNameDraft}
            onEndEditing={() => setName(nameDraft)}
            placeholder="Your name"
            placeholderTextColor={theme.colors.inkFaint}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            maxLength={40}
            accessibilityLabel="Your name"
            accessibilityHint="For the greeting on Search"
            style={s.name}
          />
          {isSignedIn ? (
            <Text variant="label" color="inkSoft" numberOfLines={1}>
              {user?.primaryEmailAddress?.emailAddress ?? "Signed in"}
            </Text>
          ) : (
            <Text variant="label" color="inkSoft" numberOfLines={2}>
              Sign in to bring your progress to a new phone.
            </Text>
          )}
        </View>
        {isSignedIn ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              haptics.select();
              router.push("/sign-in");
            }}
          >
            <Glass interactive primary style={s.signIn}>
              <Text color="paper">Sign in</Text>
            </Glass>
          </Pressable>
        )}
      </View>

      {/* Find any setting by name (owner, 18 Dec: "everything is so hidden"). */}
      <Glass interactive style={s.find}>
        <Svg width={17} height={17} viewBox="0 0 24 24">
          <Circle cx={11} cy={11} r={6.5} stroke={theme.colors.inkSoft} strokeWidth={2} fill="none" />
          <Path d="M16 16l4.5 4.5" stroke={theme.colors.inkSoft} strokeWidth={2} strokeLinecap="round" />
        </Svg>
        <TextInput
          value={find}
          onChangeText={setFind}
          placeholder="Search settings"
          placeholderTextColor={theme.colors.inkSoft}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel="Search settings"
          style={s.findInput}
        />
      </Glass>
      {found.length > 0 ? (
        <RowCard
          rows={found.map((x) => ({ label: x.label, hint: x.where, href: x.href as Href }))}
          onPick={(r) => {
            /* A setting in the hub opens its section here; one in the reader goes there. */
            if (r.href === "/settings") return setFind("");
            if (!String(r.href).startsWith("/settings/")) return router.push(r.href);
            setFind("");
            toggle(String(r.href), true);
          }}
        />
      ) : find.trim() ? (
        <Text color="inkSoft" style={{ textAlign: "center" }}>
          Nothing by that name. Try another word.
        </Text>
      ) : null}

      <View style={[s.looks, find.trim() ? { display: "none" } : null]}>
        <ThemeCards value={(plainLook(theme.key) ?? "") as never} onPick={setThemeChoice} w={cardW} lines={false} repick={themeChoice === "system"} />
      </View>

      {found.length > 0 || find.trim() ? null : (
        <>
          {[own, durus, switches, you].filter((x) => x.length).map((items) => (
            <List key={items[0].label} items={items} openAt={openAt} onToggle={toggle} onOpenY={(y) => (openY.current = y)} />
          ))}
        </>
      )}
    </SettingsPage>
  );
}
