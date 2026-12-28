"""Prints the word checker's graph: inputs, outputs, every weight's shape and every step, so it can be rebuilt to train."""
import collections, sys
import onnx
from onnx import numpy_helper as nh
m = onnx.load(sys.argv[1]); g = m.graph
dims = lambda v: [d.dim_param or d.dim_value for d in v.type.tensor_type.shape.dim]
print("opset", [(o.domain, o.version) for o in m.opset_import], "by", m.producer_name, m.producer_version)
for v in g.input: print("IN", v.name, dims(v), v.type.tensor_type.elem_type)
for v in g.output: print("OUT", v.name, dims(v))
print("OPS", collections.Counter(n.op_type for n in g.node).most_common())
W = {i.name: nh.to_array(i) for i in g.initializer}
print("WEIGHTS", len(W), "numbers", sum(a.size for a in W.values()))
for k, a in W.items(): print("W", k, a.dtype, list(a.shape), a.ravel()[:4].tolist() if a.size <= 8 else "")
def attr(a):
    v = onnx.helper.get_attribute_value(a)
    return f"{a.name}={nh.to_array(v).ravel()[:6].tolist() if isinstance(v, onnx.TensorProto) else ('<graph>' if isinstance(v, onnx.GraphProto) else v)}"
for i, n in enumerate(g.node): print("N", i, n.op_type, n.name, list(n.input), "->", list(n.output), " ".join(attr(a) for a in n.attribute))
