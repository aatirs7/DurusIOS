#!/bin/bash
# Opens the app on a fresh simulator install, past the welcome, and takes a
# picture of several pages. Fails if the app closes at any point.
# Usage: pages.sh <Durus.app> <name> <folder>   (ID = a simulator, booted)
set -u
APP="$1"; N="$2"; OUT="$3"; B=com.elysiumventures.durus
mkdir -p "$OUT"
# Uninstalled first: an update's code is copied out of the app on first opening, and the copy outlives a reinstall.
xcrun simctl terminate "$ID" $B 2>/dev/null
xcrun simctl uninstall "$ID" $B
xcrun simctl install "$ID" "$APP" || exit 1
xcrun simctl launch "$ID" $B; sleep 25
xcrun simctl io "$ID" screenshot "$OUT/$N-0-first.png" 2>/dev/null
xcrun simctl terminate "$ID" $B; sleep 2
# The 2026 recap is marked as seen, and the place is known, so neither covers the pages.
xcrun simctl privacy "$ID" grant location $B; xcrun simctl location "$ID" set 40.7128,-74.0060
# Setup is marked as done, the way finishing it does.
python3 - "$(xcrun simctl get_app_container "$ID" $B data)" <<'PY' || exit 1
import glob, json, os, sys
m = next(iter(glob.glob(os.path.join(sys.argv[1], "Library", "**", "RCTAsyncLocalStorage_V1", "manifest.json"), recursive=True)), None)
if not m: sys.exit("no saved state found")
d = json.load(open(m)); s = json.loads(d["durus:session"])
s["state"]["onboardedAt"] = 1767225600000
d["durus:session"] = json.dumps(s); 
d["durus:wrapped"] = json.dumps({"state": {"seen": True, "flower": None, "wishes": []}, "version": 1})
json.dump(d, open(m, "w")); print("setup marked as done")
PY
P=$(xcrun simctl launch "$ID" $B | awk '{print $NF}'); sleep 25
xcrun simctl io "$ID" screenshot "$OUT/$N-1-open.png" 2>/dev/null
K=2
for U in surah/112 qibla settings/help settings barakah; do
  xcrun simctl openurl "$ID" "durus://$U"; sleep 8
  xcrun simctl io "$ID" screenshot "$OUT/$N-$K-${U//\//-}.png" 2>/dev/null
  # The same process all along: closing and being opened again by a link would hide a crash.
  kill -0 "$P" 2>/dev/null || { echo "FAIL $N closed at $U"; exit 1; }
  K=$((K + 1))
done
echo "PASS $N stayed open"
