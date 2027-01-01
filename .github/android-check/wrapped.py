"""Opens every version of the wrapped and plays it by touch. Needs an update made with the preview switched on, which is only ever made for the test channel.

PART: "wrapped-full" tells an example with everything in it, "wrapped-light" a quiet year.
"""
import re
import time

from phone import PART, PKG, adb, alive, finish, go, looks_right, nodes, open_app, problems, setup, shot, tap_words

SIZE = [0, 0]


def swipe(x1, y1, x2, y2, ms):
    w, h = SIZE
    adb("shell", "input", "swipe", str(int(x1 * w)), str(int(y1 * h)), str(int(x2 * w)), str(int(y2 * h)), str(ms))


# What is done on each page before moving on.
PLAY = {
    "The garden": [(0.3, 0.3, 0.3, 0.3, 60), (0.5, 0.35, 0.5, 0.35, 1800), (0.7, 0.35, 0.4, 0.45, 500)],
    "Guess first": [(0.5, 0.7, 0.55, 0.5, 600)],
    "The road": [(0.8, 0.55, 0.3, 0.55, 500), (0.4, 0.7, 0.4, 0.7, 60)],
    "What kind of reader are you?": [(0.5, 0.7, 0.5, 0.45, 600), (0.42, 0.7, 0.5, 0.45, 600), (0.5, 0.92, 0.5, 0.92, 1600)],
    "Sixteen doors": [(0.6, 0.5, 0.6, 0.5, 60)],
}
ON = ["Start", "Start walking", "That\u2019s my guess", "Next", "Walk on", "Next door", "Al-Mulk", "Al-Kahf", "An-Nahl", "Al-Kawthar", "Reading", "Patience"]

open_app()
setup()
SIZE[:] = [int(v) for v in re.findall(r"(\d+)x(\d+)", adb("shell", "wm", "size").decode())[-1]]
# The moving parts are what is being tried, so motion goes back on.
for scale in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"):
    adb("shell", "settings", "put", "global", scale, "1")
adb("shell", "am", "force-stop", PKG)
adb("shell", "am", "start", "-W", "-n", f"{PKG}/.MainActivity", timeout=120)
time.sleep(12)

for name, play in PLAY.items():
    adb("shell", "am", "force-stop", PKG)
    adb("shell", "am", "start", "-W", "-n", f"{PKG}/.MainActivity", timeout=120)
    time.sleep(10)
    go("wrapped-preview", 5)
    tap_words("Show an example with everything in it" if PART == "wrapped-full" else "Show a light year")
    time.sleep(1)
    if not tap_words(name):
        problems.append(f"Not in the list: {name}")
        shot(f"{name}-missing")
        continue
    time.sleep(4)
    shot(f"{name}-open")
    if not alive(f"opening {name}"):
        continue
    moved = 0
    for page in range(12):
        for p in play:
            swipe(*p)
            time.sleep(0.6)
        time.sleep(1.5)
        shot(f"{name}-{page}")
        if not alive(f"{name}, page {page}"):
            break
        words = {(t or d).strip() for t, d, *_ in nodes()}
        if "Done" in words:
            tap_words("Done")
            time.sleep(2)
            shot(f"{name}-done")
            alive(f"closing {name}")
            break
        hit = tap_words(*ON)
        moved += bool(hit)
        print(name, page, hit, flush=True)
        time.sleep(2.5)
    looks_right(name)
    if not moved:
        problems.append(f"Could not get past the first page: {name}")
print(adb("shell", "dumpsys", "meminfo", PKG).decode(errors="replace")[:1500], flush=True)
finish()
