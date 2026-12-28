#!/usr/bin/env bash
# Practice material from several reciters, then training, then the old and the new checker on reciters the training never heard.
# The recordings and what is made from them stay on this machine and go with it; only scores and the new checker are kept.
set -euo pipefail
B="$PWD/scripts/recite-bench"; W="$PWD/work"; PY="$PWD/v/bin/python"; C=~/.cache/tilawa/tilawa-v5-word-microscope-int8@1/model.onnx
SURAHS="2,3,4,7,8,9,11,12,16,18,20,22,23,24,25,31,34,36,42,46,54,56,67,68,70,75,77,78,79,81,83,87,89,90,92,97"
recite() { local log="$PWD/log-$(basename "$1")-$SECONDS.txt"; bash "$B/train/recite.sh" "$@" > "$log" 2>&1 || { tail -25 "$log"; exit 1; }; echo "$(basename "$1") recited $(date -u +%H:%M)"; }
mkdir -p "$W"; folders=""
for r in $RECITERS; do FEEDS=1 recite "$W/$r" "$r" "$SURAHS" "$AYAHS" "$EACH" "$CHANGED"; folders="$folders $W/$r"; done
cp $C first.onnx
(cd "$B/cloud" && WORK="$W" npx tsx sounds.mts "$W/../sounds.json")
"$PY" -u "$B/train/train.py" first.onnx new.onnx "$MINUTES" "$KEEP" "$RIVAL" $folders
for r in $JUDGES; do
  J="$W/judge-$r"; mkdir -p kept/old/scores-$r kept/new/scores-$r
  recite "$J" "$r" "$SURAHS" "$AYAHS" "$EACH" "$CHANGED"; mv "$J"/out/*.sc.jsonl kept/old/scores-$r/
  cp new.onnx $C; recite "$J" "$r" "$SURAHS" "$AYAHS" "$EACH" "$CHANGED"; mv "$J"/out/*.sc.jsonl kept/new/scores-$r/; cp first.onnx $C
done
cp new.onnx new.pt kept/
