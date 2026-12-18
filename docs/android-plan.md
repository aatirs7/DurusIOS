# Android: what has to change (survey, 18 Dec 2026)

Rule from the owner: do not change the iOS app. Every change below is an Android-only path (a Platform check, or config only Android reads).

## Stops the build or crashes
1. app.json has no `android` block: package name, adaptive icon (foreground, background, monochrome), notification icon, blockedPermissions.
2. eas.json has only ios keys: add android to the profiles (preview as apk), a submit profile for Play (needs a Google service account key from the owner, and the first upload to Play is manual).
3. onnxruntime-react-native 1.24.3 (the recitation model) probably does not build on Android with Gradle 9: build.gradle:10 pins an old Android Gradle plugin, :245-250 uses VersionNumber and latest.integration. Tilawa's README says its React Native entry needs four build fixes. Needs a patch or config plugin, then a real device test. If it cannot be made to build in time, Android ships without reciting (canRecite() false) and the three "from the App Store" lines get Android wording.
4. ActionSheetIOS at src/app/surah/[n].tsx:803 (button at :903) crashes on tap.
5. The five EXPO_PUBLIC_* values must exist as EAS environment variables for Android builds.

## Looks or works wrong
- Tab bar: NativeTabs in src/app/(tabs)/_layout.tsx:29-45 has SF Symbols only, so no icons on Android; needs Android icons and colours. TAB_ROOM = 88 (home.tsx:74, map.tsx:60,889,916) leaves a gap over an opaque bar. TabSwipe edge strips sit on the back gesture.
- Splash and AnimatedSplash (pixel match assumed), adaptive icon masks cut the wordmark.
- Keyboard: KeyboardAvoidingView behaviour is undefined on Android in onboarding.tsx:748,835, paste.tsx:82, review.tsx:106, sign-in.tsx:166; home.tsx:718-719 listens for keyboardWillShow which Android never fires; automaticallyAdjustKeyboardInsets (home.tsx:879) is iOS only. Edge to edge is forced on target 36.
- Back button: no handling; BackBar.tsx:94-97 Stay / Leave is skipped.
- Share.share({ url }) drops the file on Android: settings/account.tsx:198, components/Picture.tsx:40 (needs expo-sharing, a native module, fine for a first Android build).
- Mushaf pinch zoom uses maximumZoomScale (mushaf.tsx:339), iOS only.
- writingDirection "rtl" (31 uses) is an iOS only style; Arabic font padding (includeFontPadding) and the mushaf line fit (src/quran/mushafFit.ts) were measured on iOS.
- BlurView without Android settings shows a tint only (Backdrop.tsx:40, FlowerGround.tsx:71). pageSheet modals become full screen.
- Notifications: create the channel before asking permission (lib/notifications.ts:72-99); no notification icon.
- Wording: "from the App Store" (recite.tsx:114, revise.tsx:64, MemorizeTest.tsx:321), "iOS Settings" (settings/reminders.tsx:72, settings/kit.tsx:152), widget instructions (prayer/PrayerSettings.tsx:36), home.tsx:244.
- Glass falls back to solid surfaces cleanly; GlideTabs falls back to PlainTabs; widgets and Live Activity are no-ops.
- Sign in: Apple and Google both go through Clerk's browser flow and work; decide whether Apple shows on Android. Clerk must allow the durus:// redirect.
- Progress backup "survives deleting the app" does not hold on Android (SecureStore is erased on uninstall).
- OTA: updates have been published for ios only; Android needs --platform android (or all) and its own first native build.

## Play Store
- Permissions to block: SYSTEM_ALERT_WINDOW, storage, ACCESS_FINE_LOCATION. Kept: microphone, coarse location, notifications, boot, vibrate, internet.
- Data safety form: email and name (Clerk), lesson answers and memorization marks (durus.space), search queries (durus.space and an outside AI), anonymous usage counts, crash logs, a random device key for backup, approximate location (on the phone), audio (reciting stays on the phone; voice search may use Google's recognizer). Encrypted in transit, deletion in the app.
- Play requires a web address where an account deletion can be requested.
- 16 KB page alignment for native libraries (onnxruntime, the audio library).
- A new personal developer account must run a closed test with 12 testers for 14 days before production. Listing, content rating, screenshots are separate from Apple's.
