/*
  The next prayer on the watch face. Its id must start with the watch app's id.
  This folder's name must sort before "watch": the plugin works from last to
  first, and it puts this inside the watch app only if that exists by then.
*/
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: "watch-widget",
  name: "DurusComplication",
  displayName: "Durus",
  bundleIdentifier: ".watch.complication",
  deploymentTarget: "10.0",
  colors: { $accent: "#7fa0dc", $widgetBackground: "#131722" },
  entitlements: { "com.apple.security.application-groups": ["group.com.elysiumventures.durus"] },
};
