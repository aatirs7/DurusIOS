#!/usr/bin/env bash
# One reciter, one group of surahs: correct recitation, planted mistakes, and both again in changed voices.
set -euo pipefail
cd "$(dirname "$0")"
O="$WORK/out"
t() { npx tsx "$@"; }
all() { local bad=0; for p in $(jobs -p); do wait "$p" || bad=1; done; return $bad; }
t fetch.mts "$RECITER" "$SURAHS" "$AYAHS"
for p in 0 1 2 3; do t clean.mts plain $p 4 plain & done; all
t slips.mts slip "" make 1 "$EACH"
for p in 0 1 2 3; do t slips.mts slip "" $p 4 & done; all
i=0; for v in phone high fast dull; do t clean.mts $v 0 1 $v "$CHANGED" & done; all
cd "$O"; T=$(ls *.jsonl | grep -v '\.sc\.' | sed 's/\.jsonl$//'); cd - >/dev/null
echo $T | xargs -n 6 -P 4 npx tsx score.mts
wc -l "$O"/*.sc.jsonl | tail -1
