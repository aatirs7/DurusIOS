import { useAuth, useUser } from "@clerk/clerk-expo";
import { BlurView } from "expo-blur";
import { StudioTeaser } from "@/widgets/StudioTeaser";
import { studioOpen } from "@/widgets/sync";
import Constants from "expo-constants";
import { useRouter, type Href } from "expo-router";
import { Fragment, useRef, useState, type ComponentType, type ReactNode } from "react";
import { LayoutAnimation, Pressable, ScrollView, Switch, TextInput, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { ThemeCards } from "@/onboarding/ThemePick";
import { canLocate } from "@/prayer/location";
import { METHODS, methodFor } from "@/prayer/times";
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
import PhoneSettings from "@/app/settings/phone";
import PrayerTimesSettings from "@/app/settings/prayer";
import RemindersSettings from "@/app/settings/reminders";
import { Embedded, hourLabel, SettingsPage, syncLine, useFocusTick, useSettingsConfig, useSwitchColors } from "@/settings/kit";
import { usePrayer } from "@/state/prayer";
import { usePrefs } from "@/state/prefs";
import { useThemeChoice } from "@/state/theme";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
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
  match: { height: 28, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(1) },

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
  part: { gap: space(0.75) },
  partTitle: { textAlign: "center" },
}));

/* Flat line glyphs, drawn like the gear and the moon in the top bar. */
type GlyphName = "book" | "bell" | "sunrise" | "phone" | "person" | "info" | "down" | "pin";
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
  A section of the hub: its row, and what it holds, which opens in place
  under the row and closes again (owner, 18 Dec: "I don't like how each
  section opens a new page. Make it like drop down"). One is open at a time.
  The row is its own piece of glass, tinted while open; what it holds sits
  below it on glass of its own, never glass inside glass.
*/
type Part = Row & { glyph: GlyphName; Body: ComponentType };
function Section({ part, open, onToggle, onLayoutY }: { part: Part; open: boolean; onToggle: () => void; onLayoutY: (y: number) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const Body = part.Body;
  return (
    /* Open, the row and what it holds share one tinted panel, so it reads as one thing that has opened (owner, 18 Dec: the topic was not attached to its drop down). The panel is a plain view; only the row and the groups inside are glass. */
    <View onLayout={(e) => onLayoutY(e.nativeEvent.layout.y)} style={open ? [s.panel, { borderColor: withAlpha(theme.colors.lapis, 0.28) }] : null}>
      {/* The ground behind an open section is blurred and tinted, so its settings read cleanly over the flowers (owner, 18 Dec). A blur view, not glass: the row and groups on it are the glass. */}
      {open ? (
        <>
          <BlurView pointerEvents="none" intensity={38} tint={theme.dark ? "dark" : "light"} style={s.fill} />
          <View pointerEvents="none" style={[s.fill, { backgroundColor: withAlpha(theme.colors.lapis, 0.07) }]} />
        </>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel={part.label} accessibilityHint={part.hint} accessibilityState={{ expanded: open }} onPress={onToggle}>
        <Glass interactive tint={open ? theme.colors.lapisWash : undefined} style={[s.card, s.row, { paddingVertical: space(1.5) }]}>
          <View style={s.glyph}>
            <Glyph name={part.glyph} color={theme.colors.lapis} />
          </View>
          <View style={s.texts}>
            <Text style={s.label}>{part.label}</Text>
            <Text variant="label" color="inkSoft" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {part.hint}
            </Text>
          </View>
          <Svg width={16} height={16} viewBox="0 0 24 24">
            <Path d={open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} stroke={open ? theme.colors.lapis : theme.colors.inkFaint} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        </Glass>
      </Pressable>
      {open ? (
        <View style={s.panelBody}>
          <Embedded.Provider value>
            <Body />
          </Embedded.Provider>
        </View>
      ) : null}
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
          {/* The line has about 241 points on a 393 wide phone; "Privacy, report a problem, version 1.2.3" is about
              252 and lost the version. It shrinks a little before it is cut. */}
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
  then the short one looked like a stock list). One screen on the app's own
  ground: who you are, the looks from onboarding, and two cards of rows that
  each say what is inside and open a short page under app/settings/. Small
  enough to draw in one pass, so nothing arrives a frame late.
*/
export default function SettingsHub() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const sw = useSwitchColors();
  const { profileId, config } = useSettingsConfig();
  const themeChoice = useThemeChoice((st) => st.choice);
  const setThemeChoice = useThemeChoice((st) => st.setChoice);
  const name = usePrefs((st) => st.name);
  const setName = usePrefs((st) => st.setName);
  const adhkarReminder = usePrefs((st) => st.adhkarReminder);
  const keepPlace = usePrefs((st) => st.keepPlace) === true;
  const setKeepPlace = usePrefs((st) => st.setKeepPlace);
  const offlineAudio = usePrefs((st) => st.offlineAudio) === true;
  const place = usePrayer((st) => st.place);
  const method = usePrayer((st) => st.method);
  const [nameDraft, setNameDraft] = useState(name);
  const [find, setFind] = useState("");
  /* The section open in place, by its page. */
  const [openAt, setOpenAt] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);
  const ys = useRef<Record<string, number>>({});
  const toggle = (href: string, bring = false) => {
    haptics.select();
    LayoutAnimation.configureNext(LayoutAnimation.create(240, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
    setOpenAt((now) => (now === href && !bring ? null : href));
    /* Once it has been laid out again, bring its row to the top. */
    if (bring) setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, (ys.current[href] ?? 0) - space(1)), animated: true }), 320);
  };
  const reciterId = usePrefs((st) => st.reciterId) ?? 7;
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  /* Fresh each time the hub is back in view, so the sync line is current after Sync now. */
  const tick = useFocusTick();

  if (profileId === null || !config) return null;

  const initial = nameDraft.trim().charAt(0).toUpperCase();
  /* The onboarding cards, smaller: three across with room to lift. */
  const cardW = Math.round((width - 2 * MARGIN) * 0.19);

  const reminders = [
    adhkarReminder ? "Adhkar 6:00 AM" : null,
    config.remindersOn
      ? `Study ${hourLabel(config.reminderHour)}${config.secondReminderOn ? ` and ${hourLabel(config.reminderHour2)}` : ""}`
      : null,
  ].filter(Boolean);
  const methodShort = place ? (METHODS.find((m) => m.value === (method ?? methodFor(place.country)))?.label ?? "").split(" (")[0] : "";
  const version = Constants.expoConfig?.version;
  const found = findSettings(find);

  const quran: Part[] = [
    { glyph: "down", label: "Offline and recitation", hint: `${reciterName(reciterId)}, ${offlineAudio ? "saved for offline" : "not downloaded yet"}`, href: "/settings/offline" as Href, Body: OfflineSettings },
    ...(canLocate()
      ? [{ glyph: "sunrise" as const, label: "Prayer times", hint: place ? [place.name, methodShort].filter(Boolean).join(", ") : "Set your location", href: "/settings/prayer" as const, Body: PrayerTimesSettings }]
      : []),
    /* The widget studio has a row of its own (owner, 19 Dec: "Where do I see widget studio"). */
    ...(studioOpen() ? [{ glyph: "sunrise" as const, label: "Widget studio", hint: "Design your Home Screen widgets", href: "/widgets" as Href, Body: StudioTeaser }] : []),
    { glyph: "bell", label: "Reminders", hint: reminders.length ? reminders.join(", ") : "Off", href: "/settings/reminders", Body: RemindersSettings },
  ];
  const learn: Part[] = [
    { glyph: "book", label: "Arabic course", Body: LearningSettings, hint: `${lessonLabel(config.currentLesson, highestBookLesson(db))}, ${config.newPerDay} new a day`, href: "/settings/learning" },
  ];
  const rest: Part[] = [
    { glyph: "phone", label: "Backup, haptics and motion", Body: PhoneSettings, hint: `Haptics ${config.hapticsEnabled ? "on" : "off"}, tips, problem report`, href: "/settings/phone" },
    { glyph: "person", label: "Account and data", Body: AccountSettings, hint: isSignedIn ? "Sync, export, delete account" : "Sign in, export your data", href: "/settings/account" },
    { glyph: "info", label: "About and help", Body: HelpSettings, hint: `Privacy, report a problem${version ? `, version ${version}` : ""}`, href: "/settings/help" },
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
            <>
              <Text variant="label" color="inkSoft" numberOfLines={1}>
                {user?.primaryEmailAddress?.emailAddress ?? "Signed in"}
              </Text>
              <Text variant="label" color="inkSoft" numberOfLines={1}>
                {syncLine(profileId, tick)}
              </Text>
            </>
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
          placeholder="Search settings: offline, reciter, reminders"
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
        <PrivateLooks />
        <GiftLinks />
        {/* System lives under the looks: on, Durus follows the phone between Light and Dark. */}
        <View style={s.match}>
          <Glyph name="phone" color={theme.colors.inkSoft} size={16} />
          <Text variant="label" color="inkSoft">
            Match the phone
          </Text>
          <Switch
            value={themeChoice === "system"}
            onValueChange={(on) => {
              haptics.select();
              setThemeChoice(on ? "system" : (plainLook(theme.key) ?? "flower"));
            }}
            trackColor={sw}
            accessibilityLabel="Match the phone's light or dark setting"
            style={{ transform: [{ scale: 0.8 }] }}
          />
        </View>
      </View>

      {found.length > 0 || find.trim() ? null : (
        <>
          {/* On the page itself, not inside a section (a friend's ask; owner, 28 Dec: "less hidden"). */}
          <Glass style={[s.card, s.row, { paddingVertical: space(1.5) }]}>
            <View style={s.glyph}>
              <Glyph name="pin" color={theme.colors.lapis} />
            </View>
            <View style={s.texts}>
              <Text style={s.label}>Open where I left off</Text>
              <Text variant="label" color="inkSoft">
                {keepPlace ? "Always opens on the page you were on" : "Opens on Home after an hour away"}
              </Text>
            </View>
            <Switch
              value={keepPlace}
              onValueChange={(on) => {
                haptics.select();
                setKeepPlace(on);
              }}
              trackColor={sw}
              accessibilityLabel="Open where I left off"
            />
          </Glass>
          <View style={s.part}>
            <Text variant="eyebrow" color="inkSoft" style={s.partTitle}>
              Quran
            </Text>
            {quran.map((p) => (
              <Section key={p.label} part={p} open={openAt === p.href} onToggle={() => toggle(String(p.href))} onLayoutY={(y) => (ys.current[String(p.href)] = y)} />
            ))}
          </View>
          <View style={s.part}>
            <Text variant="eyebrow" color="inkSoft" style={s.partTitle}>
              Learning Arabic
            </Text>
            {learn.map((p) => (
              <Section key={p.label} part={p} open={openAt === p.href} onToggle={() => toggle(String(p.href))} onLayoutY={(y) => (ys.current[String(p.href)] = y)} />
            ))}
          </View>
          <View style={s.part}>
            <Text variant="eyebrow" color="inkSoft" style={s.partTitle}>
              You and this phone
            </Text>
            {rest.map((p) => (
              <Section key={p.label} part={p} open={openAt === p.href} onToggle={() => toggle(String(p.href))} onLayoutY={(y) => (ys.current[String(p.href)] = y)} />
            ))}
          </View>
        </>
      )}
    </SettingsPage>
  );
}
