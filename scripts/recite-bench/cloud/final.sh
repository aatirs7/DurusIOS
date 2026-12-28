#!/usr/bin/env bash
# The same recordings to today's checker and to the new one. Correct recitation as recorded and changed, and planted mistakes.
set -euo pipefail
cd "$(dirname "$0")"
all() { local bad=0; for p in $(jobs -p); do wait "$p" || bad=1; done; return $bad; }
npx tsx fetch.mts "$RECITER" "$SURAHS" "$AYAHS"
for w in today new; do
  if [ $w = today ]; then export LETTERS="file://$PWD/today/letters.ts"; else unset LETTERS; fi
  for p in 0 1 2 3; do npx tsx clean.mts plain $p 4 plain & done; all
  [ -f "$WORK/out/slip-list.json" ] || npx tsx slips.mts slip "" make 1 "$EACH"
  for p in 0 1 2 3; do npx tsx slips.mts slip "" $p 4 & done; all
  for v in phone high fast dull; do npx tsx clean.mts $v 0 1 $v "$CHANGED" & done; all
  mkdir -p "$WORK/kept/$w"; mv "$WORK"/out/*.jsonl "$WORK/kept/$w/"
done
