/*
  ONNX Runtime for the recitation engine (Tilawa), Android.

  From Tilawa's notes (docs/support.md, "Building onnxruntime-react-native
  1.24.3", fixes 3 and 4).

  What it does, to the Android project only (both are Android mods, so an iOS
  prebuild never runs them):
    - gives the library the VersionNumber class Gradle 9 no longer imports by
      default, and pins onnxruntime-android to 1.24.3, the version iOS has
      (the library asks for latest.integration)
    - registers the package in MainApplication. It ships a unimodule.json, so
      Expo treats it as an Expo module and React Native autolinking skips it.
*/
const { withProjectBuildGradle, withMainApplication } = require("@expo/config-plugins");

const GRADLE = `
// durus-onnxruntime-android
subprojects { p ->
  if (p.name == 'onnxruntime-react-native') {
    p.ext.VersionNumber = org.gradle.util.internal.VersionNumber
    p.configurations.configureEach { resolutionStrategy.force 'com.microsoft.onnxruntime:onnxruntime-android:1.24.3' }
  }
}
`;
const PACKAGES = "PackageList(this).packages.apply {";
const ADD = "add(ai.onnxruntime.reactnative.OnnxruntimePackage())";

module.exports = function withOrtAndroid(config) {
  config = withProjectBuildGradle(config, (c) => {
    if (c.modResults.language !== "groovy") throw new Error("withOrtAndroid: the root build.gradle is not groovy");
    if (c.modResults.contents.includes("durus-onnxruntime-android")) return c;
    const at = c.modResults.contents.search(/^allprojects\s*\{/m);
    if (at < 0) throw new Error("withOrtAndroid: no allprojects block in the root build.gradle");
    c.modResults.contents = c.modResults.contents.slice(0, at) + GRADLE.trimStart() + "\n" + c.modResults.contents.slice(at);
    return c;
  });
  return withMainApplication(config, (c) => {
    if (c.modResults.contents.includes(ADD)) return c;
    if (!c.modResults.contents.includes(PACKAGES)) throw new Error("withOrtAndroid: MainApplication has no PackageList(this).packages.apply block");
    c.modResults.contents = c.modResults.contents.replace(PACKAGES, `${PACKAGES}\n              ${ADD}`);
    return c;
  });
};
