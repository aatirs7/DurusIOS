"""Saves a checker the way the published one was: opset 17, then dynamic int8."""
import sys, torch
from onnxruntime.quantization import QuantType, quantize_dynamic
from checker import OUT, load
def save(m, path):
    class Net(torch.nn.Module):
        def __init__(s): super().__init__(); s.net = m
        def forward(s, fbank, lengths): (a, b, c, d, e), n = s.net(fbank, lengths); return a, b, c, d, e, n
    m.eval(); x = torch.randn(1, 120, 80); n = torch.tensor([120]); f = path + ".fp32"
    ax = {"fbank": {0: "batch", 1: "time_10ms"}, "lengths": {0: "batch"}, "lengths_20ms": {0: "batch"}} | {k: {0: "batch", 1: "time_20ms"} for k in OUT}
    torch.onnx.export(Net(), (x, n), f, input_names=["fbank", "lengths"], output_names=OUT + ["lengths_20ms"], dynamic_axes=ax, opset_version=17, dynamo=False)
    quantize_dynamic(f, path, weight_type=QuantType.QUInt8)
if __name__ == "__main__": save(load(sys.argv[1]), sys.argv[2])
