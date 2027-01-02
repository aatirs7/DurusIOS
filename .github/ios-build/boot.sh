#!/bin/bash
# Boots a simulator and prints its id. Durus's own links open without iOS asking first.
set -u
ID=$(xcrun simctl list devices available -j | python3 -c "import json,sys;d=json.load(sys.stdin)['devices'];print(next(x['udid'] for k in sorted(d,reverse=True) if 'iOS' in k for x in d[k] if 'iPhone' in x['name'] and 'Pro' in x['name'] and 'Max' not in x['name']))")
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl spawn "$ID" defaults write com.apple.launchservices.schemeapproval "com.apple.CoreSimulator.CoreSimulatorBridge-->durus" -string com.elysiumventures.durus
xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
echo "$ID"
