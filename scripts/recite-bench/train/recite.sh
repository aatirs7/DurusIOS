#!/usr/bin/env bash
# recite.sh <folder> <reciter> <surahs> <ayahs> <mistakes of each kind> <ayahs a changed voice>: practice or judging material. Its own script, so a failed step stops it.
set -euo pipefail
export WORK="$1" SEED=$2; mkdir -p "$WORK/out"; cd "$(dirname "$0")/../cloud"
all() { local bad=0; for p in $(jobs -p); do wait "$p" || bad=1; done; return $bad; }
[ -d "$WORK/pcm" ] || npx tsx fetch.mts "$2" "$3" "$4"
for p in 0 1 2 3; do npx tsx clean.mts plain $p 4 plain & done; all
[ -f "$WORK/out/slip-list.json" ] || npx tsx slips.mts slip "" make 1 "$5"
for p in 0 1 2 3; do npx tsx slips.mts slip "" $p 4 & done; all
for v in phone high fast dull; do npx tsx clean.mts $v 0 1 $v "$6" & done; all
(cd "$WORK/out"; ls *.jsonl | grep -v '\.sc\.' | sed 's/\.jsonl$//') | xargs -n 6 -P 4 npx tsx score.mts
