"""The word checker the app runs (tilawa-v5-word-microscope, MIT), rebuilt in PyTorch from the published int8 file so it can be trained."""
import numpy as np, onnx, torch
from onnx import numpy_helper as nh
from torch import nn
from torch.nn import functional as F

HEADS = {"ctc_head": 38, "gem_head": 2, "tafkheem_head": 3, "ghunna_head": 3, "qalqalah_head": 3}
OUT = ["log_probs", "gem_logits", "tafkheem_logits", "ghunna_logits", "qalqalah_logits"]

class Conv(nn.Module):
    def __init__(s, d, wide, gap):
        super().__init__()
        s.dw = nn.Conv1d(d, d, 7, padding=3 * gap, dilation=gap, groups=d); s.norm = nn.LayerNorm(d, eps=1e-5)
        s.pw1 = nn.Linear(d, wide); s.pw2 = nn.Linear(wide, d); s.gamma = nn.Parameter(torch.ones(d)); s.drop = nn.Dropout(0.0)
    def forward(s, x):
        y = s.norm(s.dw(x.transpose(1, 2)).transpose(1, 2))
        return x + s.gamma * s.drop(s.pw2(F.gelu(s.pw1(y))))

class Attn(nn.Module):
    def __init__(s, d, wide, heads=4):
        super().__init__()
        s.h = heads; s.norm1 = nn.LayerNorm(d, eps=1e-5); s.qkv = nn.Linear(d, 3 * d); s.out_proj = nn.Linear(d, d)
        s.norm2 = nn.LayerNorm(d, eps=1e-5); s.ffn = nn.Sequential(nn.Linear(d, wide), nn.GELU(), nn.Dropout(0.0), nn.Linear(wide, d)); s.drop = nn.Dropout(0.0)
    def forward(s, x, off):
        b, t, d = x.shape
        q, k, v = s.qkv(s.norm1(x)).reshape(b, t, 3, s.h, d // s.h).permute(2, 0, 3, 1, 4)
        w = (q @ k.transpose(-2, -1) * (d // s.h) ** -0.5 + off).softmax(-1)
        x = x + s.drop(s.out_proj((w @ v).transpose(1, 2).reshape(b, t, d)))
        return x + s.drop(s.ffn(s.norm2(x)))

class Checker(nn.Module):
    def __init__(s, d=192):
        super().__init__()
        gn = lambda: nn.GroupNorm(8, d, eps=1e-5)
        s.stem = nn.Sequential(nn.Conv1d(80, d, 5, padding=2), gn(), nn.GELU(), nn.Conv1d(d, d, 5, stride=2, padding=2), gn(), nn.GELU())
        s.conv_blocks = nn.ModuleList(Conv(d, 480, g) for g in (1, 2, 1, 2)); s.pos_emb = nn.Parameter(torch.zeros(1, 416, d))
        s.attn_blocks = nn.ModuleList(Attn(d, 512) for _ in range(3)); s.enc_norm = nn.LayerNorm(d, eps=1e-5)
        for n, k in HEADS.items(): setattr(s, n, nn.Linear(d, k))
    def forward(s, fbank, lengths):
        x = s.stem(fbank.transpose(1, 2)).transpose(1, 2); t = x.shape[1]
        n = ((lengths + 1) // 2).clamp(1, t); at = torch.arange(t, device=x.device)
        ok = (at[None] < n[:, None]).to(x.dtype); m = ok[..., None]
        x = x * m
        for b in s.conv_blocks: x = b(x) * m
        x = (x + s.pos_emb[:, at.clamp(max=415)]) * m
        off = (1 - ok)[:, None, None] * -10000.0
        for b in s.attn_blocks: x = b(x, off) * m
        x = s.enc_norm(x)
        return (F.log_softmax(s.ctc_head(x), -1), *(getattr(s, h)(x) for h in list(HEADS)[1:])), n

def load(path):
    """Weights out of the int8 file: (stored - zero point) * scale. Layers the exporter renamed are found by following the graph."""
    g = onnx.load(path).graph; W = {i.name: nh.to_array(i) for i in g.initializer}; sd = {}
    real = lambda k: (W[k].astype(np.float32) - np.float32(W[k.replace("_quantized", "_zero_point")])) * W[k.replace("_quantized", "_scale")]
    for k, a in W.items():
        if k.startswith("net.") and a.dtype == np.float32 and not k.endswith("_scale"): sd[k[4:]] = a
        if k.startswith("net.") and k.endswith("_quantized"): sd[k[4:-10]] = real(k)
    for n in g.node:
        if n.op_type == "MatMulInteger": sd[name(n.name) + ".weight"] = real(n.input[1]).T
        if n.op_type in ("Mul", "Add") and n.input[1].startswith("onnx::") and "/stem/" in n.name:
            i = n.name.split("stem.")[1].split("/")[0]; sd[f"stem.{i}." + ("weight" if n.op_type == "Mul" else "bias")] = W[n.input[1]].reshape(-1)
    m = Checker(); m.load_state_dict({k: torch.from_numpy(np.array(v, dtype=np.float32)) for k, v in sd.items()}); return m.eval()

def name(node):
    """/net/attn_blocks.0/ffn/ffn.3/MatMul_quant -> attn_blocks.0.ffn.3"""
    p = node.split("/MatMul")[0].removeprefix("/net/").split("/")
    return ".".join([p[0], p[-1]] if len(p) > 1 else p)
