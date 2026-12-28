"""Harder checks than the tour: other Android versions and shapes, Arabic
phones, no internet, a phone that closes the app, reminders, and random taps.

PART: "versions" is a short walk (the workflow picks the Android version),
"small" a small phone with big text and three buttons, "tablet" a tablet held
both ways, "arabic" a phone set to Arabic, "life" the app's life on a real
phone, "reminders" whether they arrive, "monkey" thousands of random taps.
"""
import re
import sys
import time

import phone
from phone import PART, PKG, adb, alive, back, finish, go, looks_right, nodes, open_app, problems, setup, shot, tap, tap_words


def sh(*args, timeout=60):
    return adb("shell", *args, timeout=timeout).decode(errors="replace")


def wrong(what):
    problems.append(what)
    print("PROBLEM:", what, flush=True)


def root():
    adb("root")
    time.sleep(3)
    adb("wait-for-device", timeout=120)


def booted(limit=240):
    adb("wait-for-device", timeout=limit)
    end = time.time() + limit
    while time.time() < end:
        if sh("getprop", "sys.boot_completed").strip() == "1" and "package:" in sh("pm", "path", PKG):
            time.sleep(15)
            return True
        time.sleep(3)
    return False


def fling(times=1):
    size = [int(v) for v in re.findall(r"(\d+)x(\d+)", sh("wm", "size"))[-1]]
    for _ in range(times):
        sh("input", "swipe", str(size[0] // 2), str(size[1] * 3 // 4), str(size[0] // 2), str(size[1] // 4), "250")
        time.sleep(0.4)


def switches():
    """Each switch's box and whether it is on, top to bottom."""
    for _ in range(3):
        sh("uiautomator", "dump", "/sdcard/ui.xml")
        raw = sh("cat", "/sdcard/ui.xml")
        found = []
        for n in re.findall(r"<node [^>]*>", raw):
            if 'checkable="true"' in n and "Switch" in n:
                box = [int(v) for v in re.findall(r"\d+", re.search(r'bounds="([^"]*)"', n).group(1))]
                found.append((box, 'checked="true"' in n))
        if found:
            return found
        time.sleep(2)
    return []


def home():
    sh("input", "keyevent", "3")


def launch(wait=8):
    sh("monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1")
    time.sleep(wait)


def front():
    return PKG in sh("dumpsys", "activity", "activities").split("ResumedActivity", 1)[-1][:200]


def memory(where):
    m = re.search(r"TOTAL(?: PSS:)?\s+(\d+)", sh("dumpsys", "meminfo", PKG))
    print(f"Memory, {where}: {int(m.group(1)) // 1024 if m else '?'} MB", flush=True)


def grant():
    for p in ("POST_NOTIFICATIONS", "RECORD_AUDIO", "ACCESS_COARSE_LOCATION"):
        sh("pm", "grant", PKG, f"android.permission.{p}")


def tabs():
    for tab in ["Read", "Progress", "Learn", "Barakah", "Search"]:
        for _ in range(3):
            if not tap_words("Skip"):
                break
            time.sleep(1)
        if not tap_words(tab):
            wrong(f"No tab called {tab}")
        time.sleep(4)
        shot(f"tab-{tab}")
        alive(f"tab {tab}")


def pages(paths, scroll=False):
    for path in paths:
        go(path)
        if scroll:
            fling(2)
            time.sleep(1.5)
            shot(f"{path}-lower")


def search(words):
    go("home")
    field = [b for _, _, c, b in nodes() if c.endswith("EditText")]
    if not field:
        wrong("No search field")
        return
    tap(field[0])
    time.sleep(2)
    sh("input", "text", words)
    shot("search-keyboard")
    sh("input", "keyevent", "66")
    time.sleep(12)
    shot("search-results")
    alive("search")


def recite():
    """The listening engine loads its own library: the likeliest thing to fail on another Android."""
    go("recite", wait=8)
    hit = None
    for _ in range(14):
        hit = tap_words("Start reciting", "Download")
        if hit == "Start reciting":
            break
        time.sleep(5)
    time.sleep(12)
    shot(f"reciting-{hit}")
    alive("reciting")
    looks_right("reciting")
    if hit != "Start reciting":
        wrong("Reciting never started")
    tap_words("Stop")
    time.sleep(3)


COMMON = ["surah/1", "surah/18", "mushaf", "adhkar/morning", "words", "lessons", "stats", "settings", "settings/reminders", "settings/prayer"]

if PART == "arabic":
    root()
    sh("setprop", "persist.sys.locale", "ar-EG")
    sh("setprop", "ctl.restart", "zygote")
    time.sleep(20)
    booted()
if PART == "small":
    sh("wm", "size", "720x1280")
    sh("wm", "density", "320")
    sh("settings", "put", "system", "font_scale", "1.3")
    sh("cmd", "overlay", "enable", "com.android.internal.systemui.navbar.threebutton")
    time.sleep(8)
if PART == "tablet":
    sh("wm", "size", "1600x2560")
    sh("wm", "density", "320")
    time.sleep(8)
if PART != "versions":
    grant()

print("Android", sh("getprop", "ro.build.version.release").strip(), "language", sh("getprop", "persist.sys.locale").strip(), flush=True)
open_app()
setup()
memory("after setup")

if PART in ("versions", "small", "tablet", "arabic"):
    tabs()
    pages(COMMON, scroll=PART in ("small", "arabic"))
    search("patience")
    grant()
    recite()

if PART in ("small", "arabic"):
    pages(["review", "quiz", "numbers", "bookmarks", "about", "settings/help", "settings/account", "settings/offline", "sign-in"])
    go("words?test=0", wait=8)
    tap_words("Start the test")
    time.sleep(2)
    shot("test-out")

if PART == "tablet":
    # Android 16 ignores an app's wish to stay upright on a large screen.
    sh("settings", "put", "system", "accelerometer_rotation", "0")
    sh("settings", "put", "system", "user_rotation", "1")
    time.sleep(6)
    shot("on-its-side")
    alive("turned on its side")
    pages(["home", "read", "surah/1", "mushaf", "stats", "words", "settings", "adhkar/morning"])
    for turn in ("0", "1", "0"):
        sh("settings", "put", "system", "user_rotation", turn)
        time.sleep(4)
        alive("turning")
    looks_right("turning")

if PART == "life":
    # What is set stays set after the app is closed for good.
    go("settings/reminders", wait=6)
    before = switches()
    if before:
        tap(before[0][0])
        time.sleep(3)
        changed = [on for _, on in switches()]
        sh("am", "force-stop", PKG)
        launch(12)
        go("settings/reminders", wait=6)
        after = [on for _, on in switches()]
        print("Switches:", [on for _, on in before], changed, after, flush=True)
        if changed != after or changed[:1] == [before[0][1]]:
            wrong(f"A setting was not kept: {[on for _, on in before]} then {changed} then {after}")
    else:
        wrong("No switches on the reminders page")

    # The phone takes the app out of memory while it is away.
    for path in ("surah/18", "mushaf", "words"):
        go(path, wait=6)
        home()
        time.sleep(4)
        sh("am", "kill", PKG)
        time.sleep(2)
        print("Taken out of memory:", not sh("pidof", PKG).strip(), flush=True)
        launch(12)
        shot(f"back-from-memory-{path}")
        alive(f"back from memory {path}")
        looks_right(f"back from memory {path}")

    # "Don't keep activities": the window is gone each time it is left.
    sh("settings", "put", "global", "always_finish_activities", "1")
    for path in ("surah/18", "settings", "home", "adhkar/morning"):
        go(path, wait=5)
        home()
        time.sleep(3)
        launch(8)
        alive(f"window closed {path}")
        looks_right(f"window closed {path}")
        shot(f"window-closed-{path}")
    sh("settings", "put", "global", "always_finish_activities", "0")

    # Listening, and what happens when the app is left.
    def playing():
        return any(PKG in ln or "state:started" in ln for ln in sh("dumpsys", "audio").split("players:", 1)[-1][:3000].splitlines() if "state:started" in ln)

    go("surah/1", wait=6)
    print("Listen:", tap_words("Listen to the surah", "Listen"), flush=True)
    time.sleep(12)
    shot("listening")
    print("Sound while open:", playing(), flush=True)
    if not playing():
        wrong("Listening made no sound")
    home()
    time.sleep(5)
    print("Sound after leaving:", playing(), flush=True)
    launch(6)
    shot("listening-back")
    alive("listening, back")
    tap_words("Stop listening", "Stop bar")
    time.sleep(2)
    print("Sound after stop:", playing(), flush=True)

    # A long surah, scrolled hard.
    go("surah/2", wait=8)
    memory("Al-Baqarah opened")
    fling(40)
    time.sleep(3)
    shot("al-baqarah-far-down")
    memory("Al-Baqarah after 40 swipes")
    alive("Al-Baqarah")
    for n in range(8):
        go(f"surah/{20 + n}", wait=3)
    memory("eight surahs later")

    # Prayer times from a place, then the same phone after a flight.
    adb("emu", "geo", "fix", "-87.63", "41.88")
    go("barakah", wait=8)
    tap_words("Show prayer times")
    time.sleep(10)
    shot("prayer-times")
    root()
    sh("cmd", "alarm", "set-timezone", "Asia/Dubai")
    adb("emu", "geo", "fix", "55.27", "25.2")
    home()
    time.sleep(3)
    launch(15)
    shot("prayer-times-after-a-flight")
    alive("after a flight")

    # No internet, from closed.
    sh("svc", "wifi", "disable")
    sh("svc", "data", "disable")
    time.sleep(5)
    sh("am", "force-stop", PKG)
    launch(15)
    shot("no-internet")
    alive("no internet")
    pages(["surah/1", "surah/36", "mushaf", "adhkar/morning", "words", "lessons", "settings/offline", "settings/account", "sign-in"])
    go("surah/1", wait=4)
    tap_words("Listen to the surah", "Listen")
    time.sleep(8)
    shot("no-internet-listen")
    alive("no internet, listening")
    search("patience")
    sh("svc", "wifi", "enable")
    sh("svc", "data", "enable")
    time.sleep(15)
    search("patience")
    shot("internet-back")

if PART == "reminders":
    def alarms():
        return [ln.strip() for ln in sh("dumpsys", "alarm").splitlines() if PKG in ln and ("RTC" in ln or "tag=" in ln)]

    def shown():
        return re.findall(r"android\.(?:text|title)=\S* ?\(?([^)\n]*)", "\n".join(b for b in sh("dumpsys", "notification", "--noredact").split("NotificationRecord(") if b[:200].find(PKG) >= 0))

    go("settings/reminders", wait=6)
    for box, on in switches()[:2]:
        if not on:
            tap(box)
            time.sleep(3)
    shot("reminders-on")
    print("Switches:", [on for _, on in switches()], flush=True)
    tap_words("Try a reminder now")
    time.sleep(3)
    shot("try-a-reminder")
    home()
    for _ in range(20):
        time.sleep(6)
        if shown():
            break
    print("Test reminder:", shown(), flush=True)
    if not shown():
        wrong("The test reminder did not arrive")
    sh("cmd", "statusbar", "expand-notifications")
    time.sleep(3)
    shot("test-reminder")
    sh("cmd", "statusbar", "collapse")
    sh("service", "call", "notification", "1")
    planned = alarms()
    print("Planned:", len(planned), "\n".join(planned[:12]), flush=True)
    if not planned:
        wrong("Nothing is planned")

    # Tomorrow morning, a little after six.
    root()
    sh("settings", "put", "global", "auto_time", "0")
    now = int(sh("date", "+%s").strip())
    day = time.strftime("%m%d", time.gmtime(now + 86400))
    year = time.strftime("%Y", time.gmtime(now + 86400))
    old = len(shown())
    sh("date", f"{day}0559{year}.30")
    print("The clock says", sh("date").strip(), flush=True)
    for _ in range(40):
        time.sleep(10)
        if len(shown()) > old or any("adhkar" in s.lower() for s in shown()):
            break
    print("At", sh("date").strip(), "shown:", shown(), flush=True)
    if not any("adhkar" in s.lower() for s in shown()):
        sh("date", f"{day}0730{year}.00")
        time.sleep(60)
        print("At", sh("date").strip(), "shown:", shown(), flush=True)
        if not any("adhkar" in s.lower() for s in shown()):
            wrong("The morning adhkar reminder did not arrive")
    sh("cmd", "statusbar", "expand-notifications")
    time.sleep(3)
    shot("morning-reminder")
    for text, desc, _, box in nodes():
        if "adhkar" in (text + desc).lower():
            tap(box)
            break
    time.sleep(12)
    shot("reminder-opened")
    alive("opened from a reminder")
    looks_right("opened from a reminder")

    # The phone restarts and nobody opens the app: the rest must still be planned.
    planned = alarms()
    adb("reboot")
    time.sleep(20)
    if not booted():
        print("The emulator did not come back; not the app's fault", flush=True)
        phone.finish()
    time.sleep(30)
    after = alarms()
    print("Planned before a restart:", len(planned), "after:", len(after), flush=True)
    if planned and not after:
        wrong("A restart loses the reminders")

if PART == "monkey":
    for seed in (7, 21, 99):
        launch(5)
        out = sh("monkey", "-p", PKG, "-s", str(seed), "--throttle", "120", "--pct-syskeys", "0", "--pct-appswitch", "3", "--kill-process-after-error", "-v", "1500", timeout=600)
        bad = [ln for ln in out.splitlines() if re.search(r"CRASH|NOT RESPONDING|aborted", ln)]
        print(f"Random taps, seed {seed}:", bad or "fine", flush=True)
        if bad:
            wrong(f"Random taps, seed {seed}: {bad[:3]}")
            print(out[-3000:], flush=True)
        shot(f"after-random-taps-{seed}")
        sh("am", "force-stop", PKG)
        launch(10)
        shot(f"opened-again-{seed}")
        alive(f"opened again after random taps {seed}")
        looks_right(f"opened again after random taps {seed}")
    memory("after random taps")

print("Setup and pages done", flush=True)
finish()
sys.exit(0)
