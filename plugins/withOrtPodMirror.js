/*
  ONNX Runtime for the recitation engine (Tilawa), iOS.

  The onnxruntime-c pod downloads its archive from download.onnxruntime.ai,
  which since late November 2026 has served a 404 and a mismatched TLS
  certificate for every version. This points the pod at
  plugins/onnxruntime-c.podspec.json: Microsoft's own 1.24.3 podspec with only
  its source swapped for a mirror of the unmodified archive, pinned by sha256
  (b7eedc45...; checked by CocoaPods, and by hand on 4 Dec 2026). The owner
  approved the mirror on 4 Dec 2026. Drop this plugin once Microsoft's host
  serves the archive again.

  Tilawa's other three build fixes are not needed here: RN 0.83 still
  declares RCTCxxBridge, and Android is not built.
*/
const { withDangerousMod } = require("@expo/config-plugins");
const { mergeContents } = require("@expo/config-plugins/build/utils/generateCode");
const fs = require("fs");
const path = require("path");

module.exports = function withOrtPodMirror(config) {
  return withDangerousMod(config, [
    "ios",
    (c) => {
      const podfile = path.join(c.modRequest.platformProjectRoot, "Podfile");
      const src = fs.readFileSync(podfile, "utf8");
      const out = mergeContents({
        src,
        newSrc: "  pod 'onnxruntime-c', :podspec => '../plugins/onnxruntime-c.podspec.json'",
        tag: "durus-onnxruntime-c-mirror",
        anchor: /^target.+do$/,
        offset: 1,
        comment: "  #",
      }).contents;
      fs.writeFileSync(podfile, out);
      return c;
    },
  ]);
};
