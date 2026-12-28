"""Walks the Android app on an emulator and keeps a picture of every screen.

Run by .github/workflows/android-check.yml. Never signs in and types nothing
but a made up first name. Fails if the app stops at any point.

PART splits the walk over emulators at once: "drills" is the drills and
reciting, "links" is a link opening the closed app, "pages" is all the rest.
Without it one emulator does everything.
"""
import time

from phone import PART, PKG, STORE, adb, alive, back, finish, go, looks_right, nodes, open_app, problems, setup, shot, tap, tap_words

PAGES = PART in ("", "pages")
DRILLS = PART in ("", "drills")
# "bundle" is the same short walk on the very file Google Play gets.
LINKS = PART in ("", "links", "bundle")
DRILL_PATHS = ("review", "speed", "quiz", "recite", "revise", "numbers", "cases")

open_app()
setup()

if PAGES:
    for tab in ["Read", "Progress", "Learn", "Barakah", "Search"]:
        for _ in range(3):
            if not tap_words("Skip"):
                break
            time.sleep(1)
        hit = tap_words(tab)
        if not hit:
            problems.append(f"No tab called {tab}")
        time.sleep(4)
        shot(f"tab-{tab}")
        alive(f"tab {tab}")

    field = [b for _, _, c, b in nodes() if c.endswith("EditText")]
    if field:
        tap(field[0])
        time.sleep(2)
        shot("search-keyboard")
        adb("shell", "input", "text", "patience")
        adb("shell", "input", "keyevent", "66")
        time.sleep(10)
        shot("search-results")
        alive("search")
        # The keyboard may still be up, and takes the first Back.
        back()
        time.sleep(2)

for path in ["surah/1", "surah/18", "mushaf", "adhkar/morning", "bookmarks", "words", "lessons", "review", "speed", "quiz", "recite", "revise",
             "numbers", "cases", "stats", "about", "settings", "settings/prayer", "settings/reminders", "settings/offline",
             "settings/learning", "settings/account", "settings/help", "sign-in", "welcome"]:
    if not (DRILLS if path in DRILL_PATHS else PAGES):
        continue
    go(path)
    # The drills open on a few drawn cards: each is kept, then the drill under them.
    if path in ("review", "speed", "cases"):
        for card in range(6):
            hit = tap_words("Next", "Got it")
            if not hit:
                break
            time.sleep(1.5)
            shot(f"{path}-card-{card}")
            if hit == "Got it":
                break
        alive(f"{path} cards")

if STORE:
    def tips():
        for _ in range(3):
            if not tap_words("Skip", "Got it", "Not now", "Don't download", "Don\u2019t download"):
                return
            time.sleep(1)

    for tab in ["Read", "Progress", "Learn", "Barakah", "Search"]:
        tap_words(tab)
        time.sleep(4)
        tips()
        time.sleep(1)
        shot(f"store-{tab}")
        if tab == "Progress":
            for view in ("Wall", "Juz"):
                tap_words(view)
                time.sleep(3)
                shot(f"store-{view}")
        if tab == "Learn":
            tap_words("Begin", "Continue")
            time.sleep(4)
            tips()
            shot("store-words")
    field = [b for _, _, c, b in nodes() if c.endswith("EditText")]
    if field:
        tap(field[0])
        time.sleep(2)
        adb("shell", "input", "text", "I%sfeel%sanxious")
        adb("shell", "input", "keyevent", "66")
        time.sleep(5)
        tap_words("Continue")
        time.sleep(15)
        shot("store-results")
    for path in ("surah/94", "surah/13?ayah=28", "surah/1"):
        go(path, wait=6)
        tips()
        time.sleep(1)
        shot(f"store-{path}")
        for name in ("Translation", "Transliteration"):
            tap_words(name)
            time.sleep(4)
            shot(f"store-{path}-after-{name}")
        tap_words("Word by word")
        time.sleep(1)
    go("adhkar/morning", wait=5)
    go("words?test=0", wait=6)
    tap_words("Start the test")
    time.sleep(2)
    shot("store-test-out")
    # The tightest spacing cuts Quran text first: page, words, and a big word with a low tail.
    for path in ("surah/1", "surah/112", "words"):
        go(path, wait=6)
    alive("store pictures")

# Testing out of a stage of Quranic Words: begun, a word not known, a word chosen.
if PAGES:
    go("words?test=0", wait=8)
    if tap_words("Start the test"):
        time.sleep(2)
        shot("test-out-question")
        tap_words("I don't know", "I don\u2019t know")
        time.sleep(2)
        shot("test-out-next")
        alive("testing out")
        looks_right("testing out")
    else:
        problems.append("Testing out did not begin")

# Reciting: loads the listening engine, listens to silence, stops, starts once
# more and leaves mid way. The engine once took the app down as it closed.
if DRILLS:
    adb("shell", "pm", "grant", PKG, "android.permission.RECORD_AUDIO")
    go("recite", wait=8)
    for turn in range(2):
        hit = None
        for _ in range(12):
            hit = tap_words("Start reciting", "Download")
            if hit == "Start reciting":
                break
            time.sleep(5)
        time.sleep(12)
        shot(f"reciting-{turn}-{hit}")
        alive("reciting")
        looks_right("reciting")
        if turn == 0:
            print("stop:", tap_words("Stop"), flush=True)
            time.sleep(4)
            shot("reciting-stopped")
            alive("reciting stopped")
            go("recite", wait=6)
    back()
    time.sleep(3)
    alive("left while reciting")

if PAGES:
    back()
    time.sleep(2)
    shot("after-back")
    adb("shell", "cmd", "uimode", "night", "yes")
    for path in ["home", "read", "surah/1", "settings"]:
        go(path)
    # Settings was once empty here: slow to draw, or stuck?
    time.sleep(12)
    shot("settings-later")
    back()
    go("settings", wait=10)
    # Pages reopened from further back in the stack, which once closed the app.
    for path in ["surah/18", "stats", "surah/1", "settings", "surah/18", "stats", "settings"]:
        go(path)

    # Closed with Back and opened again at once: the new window once started
    # before the old one had gone, and stayed on the error page.
    for turn in range(3):
        for _ in range(12):
            back()
            time.sleep(0.4)
            if PKG not in adb("shell", "dumpsys", "activity", "activities").decode(errors="replace").split("ResumedActivity", 1)[-1][:200]:
                break
        go("settings", wait=6)

# Opened from its icon, closed with Back, then opened by a link: the link once
# lost and Search opened instead. Then the same from fully closed.
if LINKS:
    for turn in range(4):
        adb("shell", "am", "force-stop", PKG)
        time.sleep(1)
        if turn < 3:
            adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1")
            time.sleep(10)
            for _ in range(6):
                back()
                time.sleep(1)
                if PKG not in adb("shell", "dumpsys", "activity", "activities").decode(errors="replace").split("ResumedActivity", 1)[-1][:200]:
                    break
        go("surah/18", wait=8)
        if not any("al-kahf" in (t + d).lower() for t, d, *_ in nodes()):
            problems.append(f"The link was lost, turn {turn}")
            print(problems[-1], flush=True)

finish()
