import { requireOptionalNativeModule } from "expo";

/*
  Whether this is the App Store build made in January 2027 or a later one: it
  has the background refresh module, which no build before it had. Updates
  reach older builds too, so everything that build brought (the adhan sound,
  alerts through Focus, the ayah and map widgets, lock screen buttons) asks
  here first.
*/
let known: boolean | undefined;
export function nextBuild(): boolean {
  if (known !== undefined) return known;
  try {
    known = requireOptionalNativeModule("ExpoBackgroundTask") !== null;
  } catch {
    known = false;
  }
  return known;
}
