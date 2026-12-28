"""real.py <folder>: people reciting on their own phones (RetaSy Quranic Audio Dataset, CC BY 4.0, Salameh et al. 2024). The clips listeners marked correct or incorrect, as sound files, and a list. They stay on this machine."""
import glob, json, os, subprocess, sys
import pyarrow.parquet as pq
out = sys.argv[1]; os.makedirs(out + "/real", exist_ok=True); rows = []
for f in sorted(glob.glob("retasy/**/*.parquet", recursive=True)):
    t = pq.ParquetFile(f)
    for b in t.iter_batches(200):
        for x in b.to_pylist():
            if x["final_label"] not in ("correct", "in_correct"): continue
            n = len(rows); p = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "-", "-ar", "16000", "-ac", "1", "-f", "s16le", f"{out}/real/{n}.s16"], input=x["audio"]["bytes"])
            if p.returncode: print("skip", n); continue
            rows.append({"n": n, "name": x["Surah"], "text": x["Aya"], "label": x["final_label"], "who": x["reciter_id"], "judges": x["judgments_num"], "notes": x["annotation_metadata"]})
json.dump(rows, open(out + "/real.json", "w", encoding="utf8"), ensure_ascii=False); print(len(rows))
