import "@/lib/refresh";
import { ClerkProvider } from "@clerk/clerk-expo";
import { Amiri_400Regular, Amiri_700Bold } from "@expo-google-fonts/amiri";
import { AmiriQuran_400Regular } from "@expo-google-fonts/amiri-quran";
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
} from "@expo-google-fonts/ibm-plex-mono";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import { Stack, useNavigationContainerRef, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { AppState, Appearance, Platform, Text as RNText, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AnimatedSplash, SplashOver, StillSplash } from "@/components/AnimatedSplash";
import { Button } from "@/components/Button";
import { ClerkGate } from "@/components/ClerkGate";
import { ProgressBackupGate } from "@/components/ProgressBackupGate";
import { UsageGate } from "@/components/UsageGate";
import { OneRoot } from "@/components/OneRoot";
import { oneCopy } from "@/lib/oneCopy";
import { AwayReminder } from "@/components/AwayReminder";
import { GuideHost } from "@/components/Guide";
import { OfflinePrompt } from "@/components/OfflinePrompt";
import { LinkAgain } from "@/components/LinkAgain";
import { ReminderTaps } from "@/components/ReminderTaps";
import { TimeGate } from "@/components/TimeGate";
import { ThemeFade } from "@/components/ThemeFade";
import { GiftHost } from "@/gift/GiftHost";
import { ReviewAsk } from "@/components/ReviewAsk";
import { SignBackAsk } from "@/components/SignBackAsk";
import { IntroFilms } from "@/components/intro/IntroFilms";
import { PinIntro } from "@/components/PinIntro";
import { WhatsNew } from "@/components/WhatsNew";
import { PlaceKeeper } from "@/components/PlaceKeeper";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { bootOnce } from "@/data/boot";
import { DB_NAME, db, sqlite } from "@/data/client";
import { useDurusMigrations } from "@/data/migrate";
import { syncReminders } from "@/data/reminders";
import { syncWordGlosses } from "@/data/wordGlosses";
/* Registers the check that keeps downloaded recitation files matching the
   weekly re-synced records (replaced or deleted when their URL changes). */
import { keptReciters, syncChosenSurahs, syncOfflineRecitation } from "@/quran/offlineAudio";
import { refreshPlace } from "@/prayer/location";
import { useLockScreen } from "@/lib/lockScreen";
import { useSeen } from "@/lib/seen";
import { usePrayerAlerts } from "@/prayer/usePrayerAlerts";
import { MAIN_TABS } from "@/lib/fullScreen";
import { syncMushaf } from "@/quran/mushafText";
import { dropIndopak, dropOtherReciters, syncAllChapters, syncIndopak } from "@/quran/remote";
import { syncModel } from "@/recite/model";

import { usePrefs } from "@/state/prefs";
import { refreshWordsKnown } from "@/data/words";
import { useStorageStuck } from "@/state/safeStorage";
import { useSession } from "@/state/session";
import { useThemeChoice } from "@/state/theme";
import { usePrayerWidgets } from "@/widgets/usePrayerWidgets";
import { useWatch } from "@/watch/useWatch";
import { tokenCache } from "@/lib/tokenCache";
import { useLaunchUpdate } from "@/lib/launchUpdate";
import { useLiveUpdates, useUpdateSplash } from "@/lib/updates";
import { installErrorReporting, reportError } from "@/lib/errorReport";
import { installProblemLog, noteError } from "@/lib/problemLog";
import { space } from "@/theme/layout";
import { THEMES } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import { WrappedHost } from "@/wrapped/WrappedHost";

SplashScreen.preventAutoHideAsync().catch(() => {});

/*
  The boot gate.

  Holds the splash until: migrations applied and foreign keys verified, content
  seeded, the session store hydrated, and a profile id in hand.

  Clerk is deliberately NOT in that list. @clerk/expo's isLoaded can require a
  network round trip, and spec section 2 calls launching with no network round
  trip "the one architectural decision". The app reads its own local tables
  instead and lets Clerk reconcile afterwards, so a cold launch in airplane mode
  reaches Today with real counts.
*/
/*
  If any screen throws while rendering, show what went wrong instead of
  closing the app: a release build otherwise crashes on a render error, and
  a crash on launch leaves the phone stuck on a broken update. Plain React
  Native views only, so this screen cannot fail the same way.
*/
/* The light palette, read directly: no theme hook can fail here. */
const SAFE = THEMES.light.colors;

/* Uncaught errors are reported to the Durus server, with nothing about the person (src/lib/errorReport.ts). */
installErrorReporting();
installProblemLog();

export function ErrorBoundary({
  error,
  retry,
}: {
  error: Error;
  retry: () => Promise<void>;
}) {
  useEffect(() => {
    reportError(error, "screen");
    noteError(error, "screen");
  }, [error]);
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        padding: 32,
        gap: 16,
        backgroundColor: SAFE.paper,
      }}
    >
      <RNText style={{ fontSize: 22, color: SAFE.ink }}>
        Something went wrong
      </RNText>
      <RNText selectable style={{ fontSize: 13, color: SAFE.inkSoft }}>
        {String(error?.message ?? error).slice(0, 600)}
      </RNText>
      <RNText
        onPress={() => void retry()}
        style={{ fontSize: 17, color: SAFE.lapis, paddingVertical: 12 }}
      >
        Try again
      </RNText>
    </View>
  );
}

/* Starts the JavaScript again, as a new opening would. */
async function startAgain(): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- native, so only when needed
  const Updates: typeof import("expo-updates") = require("expo-updates");
  await Updates.reloadAsync();
}

export default function RootLayout() {
  /* Prayer widgets and the Live Activity (build 15 on; a no-op before it). */
  usePrayerWidgets();
  useWatch();
  usePrayerAlerts();
  useLockScreen();
  const theme = useTheme();
  const choice = useThemeChoice((s) => s.choice);
  const migration = useDurusMigrations();
  /* The page in front, for what may only happen on a main tab. */
  const pathname = usePathname();
  const nav = useNavigationContainerRef();
  const once = useMemo(() => oneCopy(() => nav.getRootState()), [nav]);
  const at = useRef(pathname);
  at.current = pathname;
  useLiveUpdates(at);
  const updating = useUpdateSplash();

  const hydrated = useSession((s) => s._hydrated);
  const stuck = useStorageStuck();
  const setActiveProfile = useSession((s) => s.setActiveProfile);

  /*
    Amiri is load-bearing rather than decorative: without it the harakat detach
    from their letters and float above the word, which makes a vowelled card
    unreadable. A missing font must still never block launch though, so a load
    error degrades to the system face rather than holding the splash.
  */
  const [fontsLoaded, fontError] = useFonts({
    Amiri_400Regular,
    Amiri_700Bold,
    AmiriQuran_400Regular,
    /* Scheherazade, Naskh and Lateef are reader choices only: loaded when picked (src/theme/lazyFonts.ts). */
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
    /* Each weight is its OWN family, and fontWeight is never set anywhere in
       the app. Registering both as "Satoshi" would let iOS synthesise. */
    "Satoshi-Regular": require("@/assets/fonts/Satoshi-Regular.ttf"),
    "Satoshi-Medium": require("@/assets/fonts/Satoshi-Medium.ttf"),
  });

  /* bootOnce is synchronous and memoised at module scope, so this is a read
     rather than a side effect that has to settle over several renders. */
  const boot = useMemo(
    () => (migration.phase === "ready" ? bootOnce() : null),
    [migration.phase],
  );

  /* Writing to an external store is what effects are actually for. */
  useEffect(() => {
    if (boot?.ok) setActiveProfile(boot.profileId);
  }, [boot, setActiveProfile]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.colors.paper).catch(() => {});

    /*
      Push the resolved theme into the OS's idea of this app's appearance.

      The native splash is drawn before any JavaScript runs, so it cannot read
      the stored theme choice - it only knows what iOS thinks the app's
      appearance is. Setting that here means the splash on the NEXT launch
      matches the theme last toggled, instead of following the system while the
      app itself follows the toggle.

      Passing null hands control back to the system, which is what "System"
      in Settings should mean.
    */
    if (choice === "system") {
      /* null is the documented way to hand appearance back to the system.
         React Native's ColorSchemeName type omits it, so the cast is about a
         narrow type rather than an unsafe call. */
      /* Android's native side stops the app on null: there the word for it is "unspecified". */
      Appearance.setColorScheme?.(Platform.OS === "android" ? "unspecified" : (null as unknown as "light"));
    } else {
      /* Flower is a light look as far as iOS is concerned. */
      Appearance.setColorScheme?.(theme.ground !== "plain" ? (theme.dark ? "dark" : "light") : choice === "flower" ? "light" : choice);
    }
  }, [theme, choice]);

  /*
    The rolling notification window is rebuilt on every foreground, and after
    every session (see review.tsx).

    It has to be re-planned rather than left alone because a DAILY trigger
    cannot consult the due count: the whole point is that a slot goes quiet when
    nothing is waiting. Time passing changes which slots deserve a notification
    even when the user has done nothing at all.
  */
  /* Woken by iOS only to refresh the widgets, nobody is looking: nothing opens, downloads or counts as a visit until somebody is. */
  const seen = useSeen();
  useEffect(() => {
    if (!boot?.ok || !seen) return;
    const profileId = boot.profileId;
    void syncReminders(db, profileId);
    /* What Read underlines and the Map lights, from the first screen on. */
    try {
      refreshWordsKnown(db, profileId);
    } catch {
      /* Read and the Map simply stay plain; Learn refreshes it on focus. */
    }
    /* Quran Foundation word meanings: fetched after install, refreshed weekly,
       quietly, on every open (src/data/wordGlosses.ts). */
    void syncWordGlosses();
    /* Every surah's translation, words and timings, downloaded quietly a few
       seconds after launch and kept fresh weekly (src/quran/remote.ts). */
    const syncQuran = () => {
      const { translationId, reciterId } = usePrefs.getState();
      /* Then, if the learner turned on offline recitation, any surah not yet
         fully on the phone downloads too (src/quran/offlineAudio.ts). */
      /* The printed mushaf's pages first (0.4 MB for all of them), so none is waited for when opened. */
      void syncMushaf().then(() => syncAllChapters(translationId, reciterId ?? 7)).then(async (all) => {
        const st = usePrefs.getState();
        /* The voice kept on the phone can be another than the one listened to; its records stay current too. */
        const kept = st.offlineAudio ? (st.offlineReciter ?? 7) : st.reciterId;
        const both = all && (kept === st.reciterId || (await syncAllChapters(st.translationId, kept)));
        if (both && st.reciterId === usePrefs.getState().reciterId) dropOtherReciters([st.reciterId, kept, ...keptReciters()]);
        if (st.reader?.font === "indopak") void syncIndopak();
        else dropIndopak();
        if (st.offlineAudio) syncOfflineRecitation(st.translationId, st.offlineReciter ?? 7);
        else syncChosenSurahs(st.translationId, st.reciterId ?? 7);
        /* The recitation model (33 MB, once), so reciting just works (src/recite/model.ts). */
        syncModel();
      });
    };
    const later = setTimeout(syncQuran, 4000);
    /* Prayer times follow the phone: a new town is picked up on opening (src/prayer/location.ts). */
    void refreshPlace();
    /* Another reciter chosen: their word times for every surah follow now, not on the next open. The recordings do not. */
    const unsub = usePrefs.subscribe((now, was) => {
      if (now.reader?.font === "indopak" && was.reader?.font !== "indopak") void syncIndopak();
      if (now.reciterId !== was.reciterId) void syncAllChapters(now.translationId, now.reciterId);
    });
    const sub = AppState.addEventListener("change", (state) => {
      /* Leaving: a surah just revised is not asked for again. */
      if (state === "background") void syncReminders(db, useSession.getState().activeProfileId ?? profileId);
      if (state !== "active") return;
      /* The profile live now: deleting the account makes a fresh one without a restart. */
      void syncReminders(db, useSession.getState().activeProfileId ?? profileId);
      void syncWordGlosses();
      /*
        Landed somewhere far with Durus still open behind: the JavaScript
        engine keeps the time zone it started with, so every time would read
        in the old one. Starting again reads the new one. Only on a main tab,
        so nothing half done is lost; the times themselves are right already.
      */
      void refreshPlace().then((far) => {
        if (far && AppState.currentState === "active" && MAIN_TABS.includes(at.current)) return startAgain();
      }).catch(() => undefined);
      syncQuran();
    });
    return () => {
      clearTimeout(later);
      unsub();
      sub.remove();
    };
  }, [boot, seen]);

  const failure =
    migration.phase === "failed"
      ? migration.error
      : boot && !boot.ok
        ? boot.error
        : null;

  const booted = !!boot?.ok && hydrated && (fontsLoaded || !!fontError);
  /* A new update is waited for here, behind the splash, for a short while at most (src/lib/launchUpdate.ts). */
  const launch = useLaunchUpdate(booted && seen);
  const ready = booted && launch.open;

  /*
    The overlay outlives the native splash. It is dismissed by its own fade
    finishing, not by a timer here, so the two never disagree about when the
    hand-off is over.
  */
  const [introDone, setIntroDone] = useState(false);
  const endIntro = useCallback(() => setIntroDone(true), []);

  /*
    Only the failure screen hides the native splash from here.

    On the normal path AnimatedSplash hides it, from its own onLayout, once it
    has actually been laid out. Hiding on `ready` instead meant the native
    splash could go one frame before the drawn one had painted, and whatever
    the window was showing underneath came through in the gap - which on a
    phone in system dark mode, running the app in light, was a black flash.
    Invisible in dark mode, because there the gap is the same colour as both
    sides of it.
  */
  useEffect(() => {
    if (failure || (stuck && !booted)) SplashScreen.hideAsync().catch(() => {});
  }, [failure, stuck, booted]);

  /*
    A migration or seed failure must not hide the splash into a broken app. It
    is the one boot failure a user can act on, and because the server holds the
    durable copy, resetting local data is recovery rather than loss.
  */
  if (failure) {
    return (
      <SafeAreaProvider>
        <Screen>
          <View style={{ flex: 1, justifyContent: "center", gap: space(2) }}>
            <Text variant="pageTitle">Durus could not start.</Text>
            <Text color="inkSoft">{failure.message}</Text>
            <Text color="inkFaint" variant="label">
              Try closing Durus and opening it again first. Resetting clears your
              words and reviews from this phone; if you are signed in, they
              download again.
            </Text>
            <Button
              label="Reset local data"
              onPress={() => {
                try {
                  sqlite.closeSync();
                  // eslint-disable-next-line @typescript-eslint/no-require-imports
                  require("expo-sqlite").deleteDatabaseSync(DB_NAME);
                } catch {
                  /* Nothing useful to do: the next launch re-runs migrations
                     against whatever is there. */
                }
              }}
            />
          </View>
        </Screen>
      </SafeAreaProvider>
    );
  }

  /* Saved data that will not open yet: say so, and keep trying behind it (src/state/safeStorage.ts). */
  if (!booted && stuck) {
    return (
      <SafeAreaProvider>
        <Screen>
          <View style={{ flex: 1, justifyContent: "center", gap: space(2) }}>
            <Text variant="pageTitle">Still opening your data.</Text>
            <Text color="inkSoft">Nothing has been deleted. If this stays here, close Durus and open it again.</Text>
          </View>
        </Screen>
      </SafeAreaProvider>
    );
  }

  if (!ready) return <StillSplash />;

  const base = theme.dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: theme.colors.paper,
      card: theme.colors.paper,
      text: theme.colors.ink,
      border: theme.colors.rule,
      primary: theme.colors.lapis,
    },
  };

  return (
    /*
      ClerkProvider wraps the tree but gates nothing. The splash was already
      lifted by the time this renders, because the boot gate above waits on
      migrations, the seed and the local account row - never on Clerk, whose
      isLoaded can require a network round trip.
    */
    <OneRoot>
    <ClerkProvider
      publishableKey={process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!}
      tokenCache={tokenCache}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          {/* The navigation theme paints each screen's first frame, before
              its own content draws. Left at the default it is a pale grey,
              which flashed on every tab opened for the first time. */}
          <NavThemeProvider value={navTheme}>
            <ClerkGate />
            <ProgressBackupGate />
            <UsageGate />
            <AwayReminder />
            <StatusBar style={theme.dark ? "light" : "dark"} />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: theme.colors.paper },
                /* Swipe right from anywhere on a page, not only the edge, to go back (the owner's ask, 4 Dec 2026). */
                fullScreenGestureEnabled: true,
              }}
            >
              {/* One copy of each page at most: a second tap while a page is still
                  opening no longer opens it twice (the owner, 13 Dec 2026). */}
              {["settings", "settings/learning", "settings/reminders", "settings/prayer", "settings/offline", "widgets", "settings/account", "settings/help", "about", "stats", "quiz", "revise", "bookmarks", "recite", "recite-lab", "prompts", "wrapped-preview", "paste", "sign-in", "numbers"].map((name) => (
                <Stack.Screen key={name} name={name} dangerouslySingular={once} />
              ))}
              <Stack.Screen name="surah/[n]" dangerouslySingular={once === true ? (_, params) => String(params.n ?? "") : once} />
              {/* The reader's page turns into the mushaf and back by a fade of its own (owner, 17 Dec), so nothing slides. */}
              <Stack.Screen name="mushaf" options={{ animation: "none" }} dangerouslySingular={once} />
              {/* Pages that swipe sideways themselves keep the edge-only back swipe. */}
              <Stack.Screen name="adhkar/[time]" options={{ fullScreenGestureEnabled: false }} />
              <Stack.Screen name="onboarding" options={{ fullScreenGestureEnabled: false }} />
              {/* After deleting the account the app fades to Welcome rather than sliding (the owner, 14 Dec 2026). */}
              <Stack.Screen
                name="welcome"
                options={({ route }) => ((route.params as { fade?: string } | undefined)?.fade ? { animation: "fade" } : {})}
              />
              {/* Spec section 7.4: motion is limited to four animations, so
                entering a drill does not slide. */}
              <Stack.Screen name="review" options={{ animation: "none" }} dangerouslySingular={once} />
              <Stack.Screen name="speed" options={{ animation: "none" }} dangerouslySingular={once} />
              <Stack.Screen name="cases" options={{ animation: "none" }} dangerouslySingular={once} />
              <Stack.Screen name="cards" options={{ animation: "none" }} dangerouslySingular={once} />
              <Stack.Screen name="words" options={{ animation: "none" }} dangerouslySingular={once} />
            </Stack>
            {/* A sibling ABOVE the Stack, so the app is already mounted
              underneath and the fade reveals a finished screen rather than an
              empty frame. */}
            <ThemeFade />
            {/* The gift that goes with the private looks: nothing for anyone without it. */}
            <GiftHost />
            <SignBackAsk />
            <ReviewAsk />
            <WrappedHost />
            <IntroFilms />
            <PinIntro />
            <WhatsNew />
            <OfflinePrompt />
            <ReminderTaps />
            <PlaceKeeper />
            <LinkAgain />
            <TimeGate />
            {/* Page guides dim the real page over everything, tab bar included. */}
            <GuideHost />
            {introDone ? null : <AnimatedSplash onDone={endIntro} waited={launch.waited} />}
            {updating ? <SplashOver /> : null}
          </NavThemeProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ClerkProvider>
    </OneRoot>
  );
}
