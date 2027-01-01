"""Opens every version of the wrapped and plays it by touch. Needs an update made with the preview switched on, which is only ever made for the test channel.

PART: "wrapped-full" tells an example with everything in it, "wrapped-light" a quiet year.
"""
import re
import time

from phone import PART, PKG, adb, alive, finish, open_app, setup, shot

SIZE = [0, 0]


def swipe(x1, y1, x2, y2, ms):
    w, h = SIZE
    adb("shell", "input", "swipe", str(int(x1 * w)), str(int(y1 * h)), str(int(x2 * w)), str(int(y2 * h)), str(ms))


# A screen that keeps moving cannot be read, so everything is pressed by its place on a Pixel 7.
NEXT = (0.5, 0.92, 0.5, 0.92, 60)
DOOR = (0.74, 0.92, 0.74, 0.92, 60)
# Each one: its place in the list, what is done on a page before moving on, and how many pages.
PLAY = {
    "garden": (0.153, [(0.3, 0.7, 0.6, 0.71, 400), NEXT], 11),
    "guess": (0.251, [(0.5, 0.7, 0.55, 0.5, 600), (0.5, 0.55, 0.5, 0.55, 60), NEXT, NEXT], 6),
    "road": (0.348, [(0.8, 0.55, 0.3, 0.55, 500), (0.4, 0.7, 0.4, 0.7, 60), NEXT], 5),
    "kind": (0.446, [(0.5, 0.7, 0.5, 0.45, 600), (0.42, 0.7, 0.5, 0.45, 600), (0.5, 0.92, 0.5, 0.92, 1600), NEXT], 7),
    "doors": (0.525, [DOOR], 15),
}

open_app()
setup()
SIZE[:] = [int(v) for v in re.findall(r"(\d+)x(\d+)", adb("shell", "wm", "size").decode())[-1]]
# The moving parts are what is being tried, so motion goes back on.
for scale in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"):
    adb("shell", "settings", "put", "global", scale, "1")
adb("shell", "am", "force-stop", PKG)
adb("shell", "am", "start", "-W", "-n", f"{PKG}/.MainActivity", timeout=120)
time.sleep(12)

# The garden was picked (owner, 31 Dec), so only it is played; take this line out to play them all.
PLAY = {"garden": PLAY["garden"]}

for name, (row, play, pages) in PLAY.items():
    adb("shell", "am", "force-stop", PKG)
    adb("shell", "am", "start", "-W", "-n", f"{PKG}/.MainActivity", timeout=120)
    time.sleep(10)
    adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", "durus://wrapped-preview", PKG)
    time.sleep(5)
    which = 0.7225 if PART == "wrapped-full" else 0.787
    swipe(0.829, which, 0.829, which, 60)
    time.sleep(1)
    shot(f"{name}-list")
    swipe(0.3, row, 0.3, row, 60)
    time.sleep(4)
    shot(f"{name}-open")
    if not alive(f"opening {name}"):
        continue
    if name == "doors":
        swipe(0.6, 0.5, 0.6, 0.5, 60)
        time.sleep(3)
    for page in range(pages):
        for p in play:
            swipe(*p)
            time.sleep(1.2)
        time.sleep(1.5)
        shot(f"{name}-{page}")
        # The flower that is held, and one of the four that are picked.
        if name == "garden" and page == 2:
            swipe(0.5, 0.34, 0.51, 0.345, 5500)
            time.sleep(1)
            shot("garden-grown")
        if name == "garden" and page == (7 if PART == "wrapped-full" else 6):
            swipe(0.7, 0.43, 0.7, 0.43, 60)
            time.sleep(2.5)
            shot("garden-picked")
        if not alive(f"{name}, page {page}"):
            break
    if name == "doors":
        swipe(0.35, 0.92, 0.35, 0.92, 60)
        time.sleep(3)
        shot("doors-all-open")
        swipe(0.5, 0.92, 0.5, 0.92, 1900)
        time.sleep(3)
        shot("doors-2027")
        alive("the end of the doors")
print(adb("shell", "dumpsys", "meminfo", PKG).decode(errors="replace")[:1500], flush=True)
finish()
