/* The Apple Watch app. Its id must start with the iPhone app's id. */
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: "watch",
  name: "DurusWatch",
  displayName: "Durus",
  bundleIdentifier: ".watch",
  deploymentTarget: "10.0",
  icon: "../../assets/brand/icon.png",
  colors: { $accent: "#7fa0dc" },
  frameworks: ["SwiftUI", "WidgetKit", "WatchConnectivity"],
  entitlements: { "com.apple.security.application-groups": ["group.com.elysiumventures.durus"] },
};
