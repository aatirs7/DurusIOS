"""same.py <checker.onnx> <out folder> <tag>: the rebuilt checker against the published one on real recitation."""
import json, sys
import numpy as np, onnxruntime as ort, torch
from checker import OUT, load
f, out, tag = sys.argv[1:]; m = load(f); ses = ort.InferenceSession(f)
x = np.fromfile(f"{out}/{tag}.fb", np.int16).reshape(-1, 80).astype(np.float32) / 2048
gap = {k: [] for k in OUT}; same = total = 0; pad = []; sites = [s for l in open(f"{out}/{tag}.jsonl", encoding="utf8") for s in json.loads(l)["sites"]]
for s in sites:
    a, t = s[-2:]; z = x[a:a + t][None]
    o = ses.run(OUT + ["lengths_20ms"], {"fbank": z, "lengths": np.array([t])})
    with torch.no_grad(): p, n = m(torch.from_numpy(z), torch.tensor([t]))
    assert int(n[0]) == int(o[5][0]), (int(n[0]), int(o[5][0]))
    for k, u, v in zip(OUT, o, p):
        v = v.numpy(); keep = u > -8 if k == "log_probs" else np.ones_like(u, bool); gap[k].append(np.abs(u - v)[keep])
    same += (o[0].argmax(-1) == p[0].numpy().argmax(-1)).sum(); total += o[0].shape[1]
    with torch.no_grad(): q, _ = m(torch.from_numpy(np.pad(z, ((0, 0), (0, 40), (0, 0)))), torch.tensor([t]))
    pad.append(float((q[0][:, :int(n[0])] - p[0]).abs().max()))
print("words", len(sites), "numbers in the model", sum(p.numel() for p in m.parameters()))
print(f"same best sound in {same}/{total} frames ({100 * same / total:.2f}%)", "padding changes at most", round(max(pad), 3))
for k, v in gap.items(): v = np.concatenate([a.ravel() for a in v]); print(k, "gap mean", round(float(v.mean()), 3), "95%", round(float(np.quantile(v, .95)), 3))
