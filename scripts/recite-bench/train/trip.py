"""trip.py <published> <saved again> <out> <tag>: the same words through both int8 files; and does the published one see padding?"""
import json, os, sys
import numpy as np, onnxruntime as ort
a, b, out, tag = sys.argv[1:]; A, B = ort.InferenceSession(a), ort.InferenceSession(b); print("bytes", os.path.getsize(a), os.path.getsize(b))
x = np.fromfile(f"{out}/{tag}.fb", np.int16).reshape(-1, 80).astype(np.float32) / 2048; g, pad, best = [], [], []
for l in open(f"{out}/{tag}.jsonl", encoding="utf8"):
    for s in json.loads(l)["sites"]:
        i, t = s[-2:]; z = x[i:i + t][None]; n = np.array([t]); u, v = (q.run(["log_probs"], {"fbank": z, "lengths": n})[0] for q in (A, B))
        w = A.run(["log_probs"], {"fbank": np.pad(z, ((0, 0), (0, 40), (0, 0))), "lengths": n})[0][:, :u.shape[1]]
        k = u > -8; g.append(np.abs(u - v)[k]); pad.append(np.abs(u - w)[k]); best.append((u.argmax(-1) == v.argmax(-1)).mean())
g, pad = np.concatenate(g), np.concatenate(pad)
print(f"saved again: gap mean {g.mean():.3f} 99% {np.quantile(g, .99):.3f}, same best sound {100 * np.mean(best):.2f}%"); print(f"published, with silence added after: gap mean {pad.mean():.3f} 99% {np.quantile(pad, .99):.3f}")
