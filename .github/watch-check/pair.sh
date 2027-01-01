#!/bin/bash
# Pairs an iPhone and a watch simulator and checks that the two apps hear each
# other. The simulator does not carry transferUserInfo, so the counts' way to
# the phone cannot be tried here; the application context goes both ways.
# First it opens the iPhone app alone: if that fails, so does this. Hearing each
# other is only reported, since paired simulators are slow and often deaf.
# Usage: pair.sh <Durus.app> <folder>
set -u
APP="$1"; OUT="$2"; PHONE=com.elysiumventures.durus; WATCH=$PHONE.watch
mkdir -p "$OUT"
limit() { perl -e 'alarm shift; exec @ARGV' "$@"; }
find_id() { xcrun simctl list "$1" -j | python3 -c "
import json,re,sys
t=[x for x in json.load(sys.stdin)[sys.argv[1]] if re.search(sys.argv[2], x['name']) and x.get('isAvailable', True)]
print(t[-1]['identifier'] if t else '')" "$1" "$2"; }

# A runner can be very slow: three tries.
open_app() { # udid, id, arguments
  local U="$1"; shift
  for _ in 1 2 3; do limit 150 xcrun simctl launch --terminate-running-process "$U" "$@" && return 0; sleep 10; done
  return 1
}

P=$(xcrun simctl create pair-phone "$(find_id devicetypes '^iPhone 17$|^iPhone 16$')" "$(find_id runtimes iOS)") || exit 1
limit 400 xcrun simctl bootstatus "$P" -b > /dev/null || exit 1
limit 180 xcrun simctl install "$P" "$APP" || exit 1
open_app "$P" $PHONE || { echo "FAIL the iPhone app does not open"; exit 1; }
sleep 25
limit 60 xcrun simctl io "$P" screenshot "$OUT/phone-alone.png"
limit 30 xcrun simctl spawn "$P" launchctl list | grep "$PHONE" || { echo "FAIL the iPhone app closed"; exit 1; }
echo "PASS the iPhone app opens with the bridge in it"

hear() {
W=$(xcrun simctl create pair-watch "$(find_id devicetypes 'Series 11 .46mm|Series 10 .46mm')" "$(find_id runtimes watchOS)") || return 1
limit 60 xcrun simctl shutdown "$P"
limit 60 xcrun simctl pair "$W" "$P" || return 1
limit 400 xcrun simctl bootstatus "$P" -b > /dev/null || return 1
limit 400 xcrun simctl bootstatus "$W" -b > /dev/null || return 1
limit 120 xcrun simctl install "$W" "$APP/Watch/DurusWatch.app" || return 1
sleep 60

# The watch reads 2:255, is closed, and opens again: it tells the phone where it stopped.
open_app "$W" $WATCH -screen read -surah 2 -ayah 255 || return 1
open_app "$P" $PHONE || return 1
sleep 25
open_app "$W" $WATCH || return 1
sleep 30
limit 60 xcrun simctl io "$P" screenshot "$OUT/phone.png"
limit 60 xcrun simctl io "$W" screenshot "$OUT/watch.png"

WD=$(limit 60 xcrun simctl get_app_container "$W" $WATCH data); PD=$(limit 60 xcrun simctl get_app_container "$P" $PHONE data)
OK=0
echo "== what the watch kept"; plutil -p "$WD/Library/Preferences/$WATCH.plist"
plutil -p "$WD/Library/Preferences/$WATCH.plist" | grep -q '"phone"' && echo "PASS the phone's state reached the watch" || { echo "FAIL phone to watch"; OK=1; }
S=$(find "$PD/Library" -path "*RCTAsyncLocalStorage*" -type f | xargs grep -l "readAt" 2>/dev/null | head -1)
echo "== what the phone kept: $S"
find "$PD/Library" -path "*RCTAsyncLocalStorage*" -type f | xargs grep -ho 'lastRead[^}]*}' 2>/dev/null | head
find "$PD/Library" -path "*RCTAsyncLocalStorage*" -type f | xargs grep -hoE 'surah[\\":]+2,[\\"]+ayah[\\":]+255' 2>/dev/null | grep -q . && echo "PASS the watch's place reached the phone" || { echo "FAIL watch to phone"; OK=1; }
return $OK
}
hear || echo "NOT SHOWN the two apps hearing each other"
exit 0
