"""train.py <checker.onnx> <new.onnx> <minutes> <keep> <rival> <folders...>: more practice for the word checker.
Correct recitation in several voices, planted mistakes and their controls. Three things are asked of it:
 say what was said (CTC); prefer it to the likeliest wrong answer (rival); and on correct words stay near the published checker (keep)."""
import glob, json, math, os, random, sys, time
import numpy as np, torch
from torch import nn
from torch.nn import functional as F
from checker import load
from save import save
src, dst, minutes, KEEP, RIVAL = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:6]); torch.manual_seed(5); random.seed(5); torch.set_num_threads(os.cpu_count())
TOK = {c: i + 1 for i, c in enumerate("|ءبتثجحخدذرزسشصضطظعغفقكلمنهويںaiuAIU~")}

class SameNorm(nn.Module):
    """Group norm over the real frames only, so padding a batch changes nothing."""
    def __init__(s, g): super().__init__(); s.weight, s.bias, s.k = g.weight, g.bias, g.num_groups; s.n = None
    def forward(s, x):
        b, d, t = x.shape; m = (torch.arange(t)[None] < s.n[:, None]).to(x.dtype)[:, None, None]; y = x.reshape(b, s.k, d // s.k, t); c = m.sum(-1, keepdim=True) * (d // s.k)
        u = (y * m).sum((2, 3), keepdim=True) / c; v = ((y - u) ** 2 * m).sum((2, 3), keepdim=True) / c
        return ((y - u) / (v + 1e-5).sqrt()).reshape(b, d, t) * s.weight[:, None] + s.bias[:, None]
def padded(m):
    a, b = SameNorm(m.stem[1]), SameNorm(m.stem[4]); m.stem[1], m.stem[4] = a, b
    # The second step's conv must see nothing past the end either.
    class Cut(nn.Module):
        def forward(s, x): return x * (torch.arange(x.shape[2])[None] < a.n[:, None])[:, None]
    m.stem[2] = nn.Sequential(nn.GELU(), Cut())
    def run(x, n): a.n, b.n = n, (n + 1) // 2; return m(x, n)
    return run

SOUND = json.load(open("sounds.json", encoding="utf8")); rows = []; feeds = []
for d in sys.argv[6:]:
    for f in sorted(glob.glob(f"{d}/out/*.sc.jsonl")):
        base = f[:-len(".sc.jsonl")]; x = np.fromfile(base + ".fb", np.int16).reshape(-1, 80); feeds.append(x)
        for a, b in zip(open(f, encoding="utf8"), open(base + ".jsonl", encoding="utf8")):
            a, b = json.loads(a), json.loads(b); slip = "kind" in b
            for w, s in zip(a["w"], b["sites"]):
                if w["conf"] < .75: continue
                said = lambda i: "" if i is None else (b["got"] if slip and b["wrong"] and i == b["wi"] else SOUND[str(i)])
                t = [said(w["pw"]), said(w["wi"]), said(w["nw"])]; hit = slip and b["wi"] in (w["pw"], w["wi"], w["nw"]); i0, i1 = w["there"]; at = len(t[0]); me = slip and w["wi"] == b["wi"]
                if me: rival = b["want"] if b["wrong"] else b["got"]
                elif hit and b["wrong"]: continue
                else:
                    c = w["ch"][0] if w["ch"] else None; q = t[1]
                    if not c and len(q) > 1: i = random.randrange(len(q)); v = q[i] in "aiuAIU"; c = [i, random.choice([z for z in ("aiuAIU" if v else "ءبتثجحخدذرزسشصضطظعغفقكلمنهوي") if z != q[i]])]
                    rival = q[:c[0]] + c[1] + q[c[0] + 1:] if c else None
                right = "".join(t)[i0:i1]; other = None if rival is None else (t[0] + rival + t[2])[i0:i1]; other = None if other == right else other
                if me and other is None: continue
                rows.append((len(feeds) - 1, s[-2], s[-1], right, other, 2 if me and b["wrong"] else 1 if me else 0))

rows = [r for r in rows if len(r[3]) and r[2] // 2 >= 1.3 * len(r[3])]; kinds = np.bincount([r[5] for r in rows], minlength=3); print("words", len(rows), "correct, control, mistaken", kinds.tolist(), flush=True)
teacher = load(src); new = load(src); T, N = padded(teacher), padded(new)
def batch(rs):
    n = torch.tensor([r[2] for r in rs]); x = np.zeros((len(rs), int(n.max()), 80), np.float32)
    for i, r in enumerate(rs): x[i, :r[2]] = feeds[r[0]][r[1]:r[1] + r[2]] / 2048
    return torch.from_numpy(x), n
def ctc(lp, n, texts):
    ids = [[TOK[c] for c in t] for t in texts]; return F.ctc_loss(lp.transpose(0, 1), torch.tensor(sum(ids, [])), n, torch.tensor([len(i) for i in ids]), reduction="none", zero_infinity=True)
with torch.no_grad():
    plain = load(src); rs = random.sample(rows, 24); x, n = batch(rs); (lp, *_), m = N(x, n); worst = 0
    for i, r in enumerate(rs): (one, *_), k = plain(x[i:i + 1, :r[2]], n[i:i + 1]); worst = max(worst, float((one[0] - lp[i, :int(k)]).exp().sub(1).abs().mul(one[0].exp()).max()))
print("batched against one at a time, biggest change in a probability", round(worst, 5), flush=True); assert worst < 1e-3
random.shuffle(rows); V = min(1500, len(rows) // 5); val, rows = rows[:V], rows[V:]; plant = [r for r in rows if r[5]]; good = [r for r in rows if not r[5]]
def judge(run):
    ok = {0: [], 1: [], 2: []}; c = []
    with torch.no_grad():
        for i in range(0, len(val), 100):
            rs = [r for r in val[i:i + 100] if r[4]]; x, n = batch(rs); (lp, *_), m = run(x, n); a, b = ctc(lp, m, [r[3] for r in rs]), ctc(lp, m, [r[4] for r in rs])
            for r, u, v in zip(rs, a, b): ok[r[5]].append(float(v - u)); c.append(float(u))
    return f"ctc {np.mean(c):.2f} | room over the rival, correct words worst 1% {np.quantile(ok[0], .01):.1f}, controls middle {np.median(ok[1]):.1f}, mistakes heard by 6: {100 * np.mean(np.array(ok[2]) > 6):.0f}%"
print("before", judge(T), flush=True); new.train(); BASE = 2e-4
opt = torch.optim.AdamW(new.parameters(), lr=BASE, weight_decay=0.01); avg = {k: v.clone() for k, v in new.state_dict().items()}; t0 = time.time(); step = 0
while (gone := (time.time() - t0) / 60 / minutes) < 1:
    for g in opt.param_groups: g["lr"] = BASE * min(1, (step + 1) / 200) * (0.02 + 0.98 * 0.5 * (1 + math.cos(math.pi * gone)))
    pool = sorted(random.choices(good, k=40 * 8) + random.choices(plant, k=24 * 8), key=lambda r: r[2])
    for i in random.sample(range(8), 8):
        rs = pool[i * 64:(i + 1) * 64]; x, n = batch(rs)
        # Hidden stripes of time and pitch, small ones: practice at hearing with something missing.
        for j in range(len(rs)):
            if random.random() < .5: b = random.randrange(70); x[j, :, b:b + random.randrange(1, 9)] = 0
        (lp, *heads), m = N(x, n)
        with torch.no_grad(): (tp, *theads), _ = T(x, n)
        frame = (torch.arange(lp.shape[1])[None] < m[:, None]).float(); calm = frame * torch.tensor([[float(r[5] != 2)] for r in rs])
        said = ctc(lp, m, [r[3] for r in rs]); loss = (said / torch.tensor([len(r[3]) for r in rs])).mean()
        h = [j for j, r in enumerate(rs) if r[4]]; other = ctc(lp[h], m[h], [rs[j][4] for j in h]); loss = loss + RIVAL * F.softplus((12 - (other - said[h])) / 4).mean()
        loss = loss + KEEP * ((tp.exp() * (tp - lp)).sum(-1) * calm).sum() / calm.sum()
        for u, v in zip(heads, theads): loss = loss + ((v.softmax(-1) * (v.log_softmax(-1) - u.log_softmax(-1))).sum(-1) * frame).sum() / frame.sum()
        opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(new.parameters(), 1.0); opt.step(); step += 1
        with torch.no_grad():
            for k, v in new.state_dict().items(): avg[k].lerp_(v, 0.002 if step > 500 else 0.05)
        if step % 400 == 0: new.eval(); print(step, f"{gone * minutes:.0f} min", judge(N), flush=True); new.train()
new.load_state_dict(avg); new.eval(); print("after", step, "steps", judge(N), flush=True)
out = load(src); names = {k.replace("stem.2.0.", "stem.2."): v for k, v in new.state_dict().items()}; out.load_state_dict(names); torch.save(out.state_dict(), dst.replace(".onnx", ".pt")); save(out, dst)
