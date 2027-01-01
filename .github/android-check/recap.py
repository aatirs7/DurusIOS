"""The 2026 recap as everyone gets it: Durus is set up with the phone's date in December 2026, then the date goes to January 2027.

It should come by itself, once; then the pill under today's ayah opens it again. Needs an emulator that allows root (google_apis).
"""
import re
import time

from phone import PKG, adb, alive, finish, looks_right, nodes, open_app, problems, setup, shot, tap_words


def day(mmdd, year):
    adb("shell", "date", f"{mmdd}1200{year}.00")
    adb("shell", "am", "broadcast", "-a", "android.intent.action.TIME_SET")
    print(adb("shell", "date").decode().strip(), flush=True)


def reopen(wait):
    adb("shell", "am", "force-stop", PKG)
    adb("shell", "am", "start", "-W", "-n", f"{PKG}/.MainActivity", timeout=120)
    time.sleep(wait)


def motion(scale):
    for name in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"):
        adb("shell", "settings", "put", "global", name, scale)


def press(x, y):
    adb("shell", "input", "tap", str(int(x * W)), str(int(y * H)))


print(adb("root").decode(), flush=True)
time.sleep(5)
adb("wait-for-device")
# The update is fetched with the right date; only the setup happens in December.
open_app()
adb("shell", "settings", "put", "global", "auto_time", "0")
day("1230", "2026")
reopen(12)
setup()
W, H = [int(v) for v in re.findall(r"(\d+)x(\d+)", adb("shell", "wm", "size").decode())[-1]]
reopen(10)
shot("december-home")
if any("recap" in (t + d).lower() for t, d, *_ in nodes()):
    problems.append("The pill is there in December")

day("0102", "2027")
motion("1")
reopen(16)
shot("january-by-itself")
alive("the recap by itself")
# Close: the cross at the top right.
press(0.925, 0.099)
time.sleep(3)
shot("january-home-moving")
motion("0")
reopen(14)
shot("january-home-second-opening")
looks_right("home in January")
# An announcement or the rating screen may have this opening; the recap itself may not come twice.
if any("2026 in durus" in t.lower() for t, *_ in nodes()):
    problems.append("The recap came by itself twice")
for _ in range(3):
    if not tap_words("Maybe later", "Not now", "Got it"):
        break
    time.sleep(3)
shot("january-home-clear")
pill = [b for t, d, _, b in nodes() if "watch your 2026 recap" in (t + d).lower()]
if not pill:
    problems.append("No pill under today's ayah")
else:
    for n in (1, 2):
        b = pill[0]
        adb("shell", "input", "tap", str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2))
        time.sleep(5)
        shot(f"pill-pressed-{n}")
        alive("the pill")
        if not any("first days" in t.lower() or "2026 in durus" in t.lower() for t, *_ in nodes()):
            problems.append(f"The pill did not open the recap, time {n}")
        press(0.925, 0.099)
        time.sleep(3)
finish()
