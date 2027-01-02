# Resume here: moving to the new laptop

## Where things stand, 1 Jan 2027, late evening (newest)

- The owner approved What's new and was given the build command (PowerShell, in `DurusIOS-build`): `npx.cmd --yes eas-cli@28.5.0 build -p ios --profile production --auto-submit`. TestFlight only. They run it themselves (Apple sign in for the new watch bundle IDs). Waiting for them to say it has started; then follow it, and send a short list of things to try. The App Store release is a separate yes, and needs a friend's proof that the watch gets data, and the watch screenshots.
- `next-build` has all of main merged, 1,760 tests pass, packing rehearsed (`build:inspect`), pushed. Mac run 53223991539 passed.
- PASSED, pictures looked at: 53236513724 (`old-build-check`: next-build's JavaScript on build 20's native app, 4a5bb42) and 53236513395 (`ios-build-check`, final code). Earlier runs of both proved little: iOS's "Open in Durus?" box, then the 2026 recap, covered the pages, and the first run may have run the old code from expo-updates' own copy. `.github/ios-build/pages.sh` now handles all three. Simulator only, signed out: no sound, notifications, watch or signing proven. Merge next-build into main before the next production update.
- Live by update for everyone: feedback form in Settings (owner reads it in Messages from people), sign in kept when the phone is locked. Live for the owner only: What's new and the update screen previews (Settings, Help and about).
- The forced update (`src/lib/storeUpdate.ts`) starts by itself 24 hours after the App Store lists a version above 1.0.0. The owner's look (`useOwnerLook` in `WhatsNew.tsx`, the preview rows) goes once the new build is out.
- The owner was told to sign in again (old 7 day sign in ran out). If it happens again after that, look for another cause.
- To do later: a playbook entry for the in-app feedback and the forced update once proven; the privacy page does not mention the feedback form yet (show the owner the wording first); look at the feedback form on Android.

## Where things stand, 1 Jan 2027, evening

- What's new is a full screen with six pages: `src/components/intro/News.tsx`, opened by `src/components/WhatsNew.tsx`, on `next-build` only, pushed. Its own tests, tsc and eslint pass; the full tests have not been run since. Seen in a browser only.
- Waiting for the owner: is this the look, any wording, and is the Qibla page fine. The pictures were sent.
- GitHub run 53217848273 (Mac check of `next-build` at f8a4a6b, before the new What's new) was still running. Look for: watch app and its complication inside Durus.app, background modes, the app opens, no crash reports.
- Then: prove on a Mac that the new code opens on build 20's native app before any update is sent from it; run all tests; give the owner the one build command (TestFlight only; the App Store needs a separate yes).
- No update from `next-build` code until then.

Written 30 December 2026, 7 pm Eastern. The relay (`from-prime.md`) has the detail of each piece; this is the short way back in.

## Where things stand, 1 Jan 2027, just after midnight (read this first)

Everything is committed, pushed and sent. iPhone update 01a2ced6, Android 01a2ced7. One small wording fix in `src/wrapped/five/Kind.tsx` (commit 9875823) goes with the next update.

Sent today, none of it seen on a phone: count survives its tick, Tahajjud, Looking back, smooth surah arrows, voice search through a pause, five Wrapped versions, redone that night with their own content (owner only, `src/wrapped/five/` and the garden in `Story.tsx`), Istighfar renamed Dhikr, listen to count (owner only), Recite or Describe, the recitation model from our own release `tilawa-v3-copy` (never delete it).

Next, each waiting on the owner:
1. Listen to count is on for everyone (owner, 1 Jan). Still wanted: 33 of each dhikr said on a real phone, and the numbers. If they are wrong: `scripts/dhikr-bench`, pushed to the branch `dhikr-bench`; `aloudGate.everyone` in `src/recite/aloud.ts` takes it back.
2. The 2026 recap is released (1 Jan). Nothing waiting. Left to do some time: remove the versions not picked (`src/wrapped/five/` except `garden.tsx` and `bits.tsx`, Tiles, Town, Water, `wrapped-preview.tsx`).
3. They try Describe.
4. Forbidden prayer times: talk first, build nothing until they say so.
5. No iPhone build until the owner gives permission.

Do not edit project files while an update is bundling. After any bundle made with `EXPO_PUBLIC_WRAPPED_PREVIEW=1` (test channel only), the next production update must have `--clear-cache`, or the switch can go out to everyone.

## State
- `main` holds everything finished. No build, update, watch or local server was running at the stop.
- iPhone and Android both have the last update sent (Wrapped previews, listening fixes, ayah card in Arabic only).

## Urgent
- **Wrapped.** Four versions are in the app, off for everyone. The owner has to pick one (or a mix) and say yes. To arrive everywhere for January 1 it must be sent before 10:00 UTC (5 am Eastern) on December 31. If the move is not finished by then, send it from the old laptop.
- Steps after the yes: make the picked style the default in `src/wrapped/WrappedHost.tsx`, set `wrappedGate.live` to true in `src/wrapped/store.ts`, change the test "is switched off in the app until the owner says yes", run all checks, send to iPhone, then Android.

## Half done
- Films 06 and 04 in the new direction: low-resolution previews made, waiting on the owner. Repo durus-marketing, branch `claude/one-take`, start with `docs/ONE-TAKE.md`. The seven originals stay untouched.
- Recitation checker: Durus stays on Tilawa 2.5. Test scripts are on the local branch `tilawa-work` and `recite-rules` has three local commits; neither is on GitHub.
- Android: ready but for the owner's D-U-N-S number, the company Play account and an hour on a real Android phone.

## Waits on the owner
- The Wrapped pick and yes (above).
- The next iPhone build: its contents are agreed, but the owner has said not to build until they say go.
- Whether the film direction is right; a sharp reader recording (13:28 into Word by word); whether "i feel anxious" may be used in a paid ad.
- Whether the Play version should need Android 8 or newer.
- A test mail to hello@durus.space, then a yes to using it on the site.
- A look on their phone at: the reciter name opening its list on every surah, the Translation button, the ayah card, the update splash on coming back.

## Setting up the new laptop
1. Pull `main`; the old laptop's main checkout was far behind on purpose, work was done in a worktree.
2. `npm ci` in DurusIOS and durus-web. Packages, `dist` and `.expo` are rebuilt, not copied.
3. Sign in to GitHub, Expo and Vercel there. Private files come from the owner, never through git.
4. Run tsc, lint and jest before the first change. Expected: tsc clean, lint 60 known problems, 1,583 tests passing.
5. Updates go by `eas-cli update`, channel production, iPhone first and then Android, one after the other.
6. Work from one laptop at a time: pull before starting, push when finished.
