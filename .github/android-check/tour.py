"""Walks the Android app on an emulator and keeps a picture of every screen.

Run by .github/workflows/android-check.yml. Never signs in and types nothing
but a made up first name. Fails if the app stops at any point.

PART splits the walk over emulators at once: "drills" is the drills and
reciting, "links" is a link opening the closed app, "pages" is all the rest.
Without it one emulator does everything.
"""
import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

PKG = "com.elysiumventures.durus"
OUT = Path("shots")
PART = os.environ.get("PART", "")
PAGES = PART in ("", "pages")
DRILLS = PART in ("", "drills")
# "bundle" is the same short walk on the very file Google Play gets.
LINKS = PART in ("", "links", "bundle")
# Clean screens for the Google Play pictures: Flower look, no name, Juz Amma marked.
STORE = PART == "store"
DRILL_PATHS = ("review", "speed", "quiz", "recite", "revise", "numbers", "cases")
OUT.mkdir(exist_ok=True)
problems: list[str] = []
count = 0


def adb(*args, timeout=60):
    return subprocess.run(["adb", *args], capture_output=True, timeout=timeout).stdout


def shot(name):
    global count
    count += 1
    safe = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    (OUT / f"{count:02d}-{safe}.png").write_bytes(adb("exec-out", "screencap", "-p"))


def nodes():
    """Every element on screen: its words and its box. Moving screens can refuse a dump, so it is tried again."""
    for _ in range(2):
        adb("shell", "rm", "-f", "/sdcard/ui.xml")
        adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
        raw = adb("exec-out", "cat", "/sdcard/ui.xml")
        try:
            root = ET.fromstring(raw)
        except ET.ParseError:
            time.sleep(1)
            continue
        out = []
        for n in root.iter("node"):
            box = [int(v) for v in re.findall(r"\d+", n.get("bounds", ""))]
            if len(box) == 4:
                out.append((n.get("text") or "", n.get("content-desc") or "", n.get("class") or "", box))
        return out
    return []


def tap(box):
    adb("shell", "input", "tap", str((box[0] + box[2]) // 2), str((box[1] + box[3]) // 2))


def tap_words(*words):
    seen = nodes()
    for w in words:
        for text, desc, _, box in reversed(seen):
            if w.lower() in (text.strip().lower(), desc.strip().lower()):
                tap(box)
                return w
    return None


def alive(where):
    if adb("shell", "pidof", PKG).strip():
        return True
    problems.append(f"The app stopped at: {where}")
    print(problems[-1], flush=True)
    adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1")
    time.sleep(8)
    return False


def looks_right(where):
    """The app can be open and still be on its error page."""
    if any("something went wrong" in t.lower() for t, *_ in nodes()):
        problems.append(f"Something went wrong: {where}")
        print(problems[-1], flush=True)


def back():
    adb("shell", "input", "keyevent", "4")


def go(path, wait=4):
    adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", f"durus://{path}", PKG)
    time.sleep(wait)
    # Tips and offers would hide the page itself.
    for _ in range(2):
        if not tap_words("Skip", "Don't download", "Don\u2019t download"):
            break
        time.sleep(1)
    shot(path or "root")
    alive(path)
    looks_right(path)


# Still pictures: a screen that never stops moving cannot be read.
for scale in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"):
    adb("shell", "settings", "put", "global", scale, "0")
# The emulator's own apps stall while it starts, and their messages would sit on top of ours.
adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
adb("shell", "am", "broadcast", "-a", "android.intent.action.CLOSE_SYSTEM_DIALOGS")
time.sleep(30)
adb("logcat", "-G", "16M")
adb("logcat", "-c")
# The bare phone, to tell its own faults (a clipped status bar) from the app's.
shot("phone-itself")
start = adb("shell", "am", "start", "-W", "-n", f"{PKG}/.MainActivity", timeout=120).decode(errors="replace")
print(start, flush=True)
# The build takes the newest update on its next opening, so it is opened twice
# more before the walk: once to fetch, once to start on it.
for _ in range(2):
    time.sleep(30)
    adb("shell", "am", "force-stop", PKG)
    time.sleep(1)
    adb("shell", "am", "start", "-W", "-n", f"{PKG}/.MainActivity", timeout=120)
time.sleep(2)
shot("splash")
time.sleep(12)
shot("first-screen")
if not alive("launch"):
    print(adb("logcat", "-d", "-s", "AndroidRuntime:E", "ReactNativeJS:E").decode(errors="replace")[-6000:])
    sys.exit("The app does not open")

FORWARD = ["Begin", "Continue", "Continue without an account", "Not now", "Skip", "Skip for now", "Start", "Done", "Got it", "Next"]
named = False
for step in range(24):
    seen = nodes()
    words = {t.strip().lower() for t, *_ in seen} | {d.strip().lower() for _, d, *_ in seen}
    if {"barakah", "progress"} <= words:
        print("Reached the tabs", flush=True)
        break
    field = [b for _, _, c, b in seen if c.endswith("EditText")]
    if field and not named and not STORE:
        named = True
        tap(field[0])
        time.sleep(2)
        shot("setup-keyboard")
        adb("shell", "input", "text", "Test")
        time.sleep(1)
        # Done puts the keyboard away: the buttons are under it.
        adb("shell", "input", "keyevent", "66")
        time.sleep(2)
    if STORE:
        tap_words("Flower look")
        if "what should we call you?" in words:
            tap_words("Skip")
            time.sleep(3)
            continue
        if any("memorized?" in w for w in words):
            # Flower asks with a short list, the other looks surah by surah.
            row = [b for t, d, _, b in seen if "all of juz amma" in (t + d).lower()]
            if row:
                tap(row[-1])
            else:
                problems.append("Nothing to mark as memorized")
            time.sleep(1)
            shot("setup-marked")
        time.sleep(1)
    # The phone's own questions (notifications, place) come first: a no is enough here.
    hit = tap_words("Don't allow", "Don\u2019t allow") or tap_words(*FORWARD)
    print("setup", step, "tapped", hit, flush=True)
    time.sleep(3)
    shot(f"setup-{step}-{hit}")
    if not alive(f"setup {step}"):
        break
    if step == 1 and not nodes():
        problems.append("The screen cannot be read")
        break
else:
    problems.append("Setup never reached the tabs")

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

log = adb("logcat", "-d", "-v", "time").decode(errors="replace")
keep = [ln for ln in log.splitlines() if re.search(r"AndroidRuntime|FATAL|ReactNativeJS|DEBUG   :|ANR in|libc    : Fatal", ln)]
(OUT / "log.txt").write_text("\n".join(keep[-1500:]), encoding="utf8")
print("\n".join(keep[-60:]))
# The whole log too: why something stopped is often said under another name.
noise = re.compile(r"uiautomator|/chatty|HWUI|EGL_emulation|gralloc|goldfish|OpenGLRenderer|app_time_stats")
(OUT / "log-full.txt").write_text("\n".join([ln for ln in log.splitlines() if not noise.search(ln)][-60000:]), encoding="utf8")
print("Frames:", adb("shell", "dumpsys", "gfxinfo", PKG).decode(errors="replace")[:900])
print("PROBLEMS:", problems or "none")
sys.exit(1 if problems else 0)

# Last walk: the room under Quran text is an empty last line.
