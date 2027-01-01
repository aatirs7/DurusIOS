#!/bin/bash
# Boots two watch simulators, the smallest and the largest, and takes a
# picture of each screen. Usage: shots.sh <DurusWatch.app> <folder>
set -u
APP="$1"; OUT="$2"; ID=com.elysiumventures.durus.watch
mkdir -p "$OUT"
# macOS has no timeout command.
limit() { perl -e 'alarm shift; exec @ARGV' "$@"; }

xcrun simctl list runtimes | grep -i watchos
RT=$(xcrun simctl list runtimes -j | python3 -c "import json,sys; r=[x for x in json.load(sys.stdin)['runtimes'] if x['isAvailable'] and 'watchOS' in x['name']]; print(r[-1]['identifier'] if r else '')")
if [ -z "$RT" ]; then echo "no watchOS simulator here"; exit 1; fi
pick() { xcrun simctl list devicetypes -j | python3 -c "
import json,re,sys
t=[x for x in json.load(sys.stdin)['devicetypes'] if re.search(sys.argv[1], x['name'])]
print(t[-1]['identifier'] if t else '')" "$1"; }
xcrun simctl list devicetypes | grep -i watch

shoot() { # udid, size name, picture name, launch arguments
  local U="$1" S="$2" N="$3"; shift 3
  limit 60 xcrun simctl launch --terminate-running-process "$U" $ID "$@" || { echo "launch failed: $S $N"; return 1; }
  sleep "${WAIT:-5}"
  limit 30 xcrun simctl io "$U" screenshot --mask=ignored "$OUT/$S-$N.png"
  limit 30 xcrun simctl io "$U" screenshot --mask=black "$OUT/$S-$N-round.png"
}

FAIL=0
for SIZE in "40:SE.*40mm" "49:Ultra 3|Ultra 2"; do
  S="${SIZE%%:*}"; T=$(pick "${SIZE#*:}")
  echo "== $S $T"
  U=$(xcrun simctl create "durus-$S" "$T" "$RT") || { FAIL=1; continue; }
  limit 400 xcrun simctl bootstatus "$U" -b || { FAIL=1; continue; }
  limit 120 xcrun simctl install "$U" "$APP" || { FAIL=1; continue; }
  while read -r N ARGS; do
    [ -z "$N" ] && continue
    shoot "$U" "$S" "$N" $ARGS </dev/null || FAIL=1
  done < "$(dirname "$0")/screens.txt"
  # Every ayah set in lines for this watch: none may change, none may be too wide.
  limit 120 xcrun simctl launch --console-pty --terminate-running-process "$U" $ID -screen measure </dev/null > "$OUT/$S-measure.txt" 2>&1 &
  for _ in $(seq 1 100); do grep -q MEASURED "$OUT/$S-measure.txt" && break; sleep 1; done
  cat "$OUT/$S-measure.txt"
  grep -q "over 0 broken 0" "$OUT/$S-measure.txt" || FAIL=1
  xcrun simctl shutdown "$U"
done
for F in "$OUT"/*-*.png; do sips -g pixelWidth -g pixelHeight "$F" | tr '\n' ' '; echo; done
exit $FAIL
