/*
  The next prayer on the watch face. Its id must start with the watch app's id.
  Apple refuses any id ending in ".complication" as "not available".
  This folder's name must sort after "watch": the plugin has to make the watch
  app first, to put this inside it. The watch check fails if it did not.
*/
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: "watch-widget",
  name: "DurusComplication",
  displayName: "Durus",
  bundleIdentifier: ".watch.widgets",
  deploymentTarget: "10.0",
  colors: { $accent: "#7fa0dc", $widgetBackground: "#131722" },
  entitlements: { "com.apple.security.application-groups": ["group.com.elysiumventures.durus"] },
};
