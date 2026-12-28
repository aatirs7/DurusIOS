"""The phone: what tour.py and more.py both use to press, read and photograph the app on an emulator."""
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
# Clean screens for the Google Play pictures: Flower look, no name, Juz Amma marked.
STORE = PART == "store"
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
        if not tap_words("Skip", "Got it", "Don't download", "Don\u2019t download"):
            break
        time.sleep(1)
    shot(path or "root")
    alive(path)
    looks_right(path)


def open_app():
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


def setup():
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


def finish():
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
