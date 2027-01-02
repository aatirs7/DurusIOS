import { requireOptionalNativeModule } from "expo-modules-core";
import { Linking, Platform } from "react-native";

import { newBuild } from "./wordAudio";

/*
  Everyone still on the first App Store build is asked to update, with no way
  round it (owner, 1 Jan 2027: "I wanna force everyone"). So it is only ever
  asked when updating is sure to work: the App Store itself says there is a
  newer version, has said so for a day (its pages are not all changed at
  once), and this iPhone can run it. With no internet, or no clear answer,
  nobody is stopped.
*/
const LOOKUP = "https://itunes.apple.com/lookup?bundleId=com.elysiumventures.durus&country=us";
const PAGE = "apps.apple.com/app/id6805107973";
const SETTLED_MS = 24 * 60 * 60_000;
const WAIT_MS = 6000;

/* Whether `a` is a later version than `b`: 1.0.10 is later than 1.0.9. */
export function later(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  if ([...x, ...y].some((n) => !Number.isFinite(n))) return false;
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

export type Listing = { version?: unknown; currentVersionReleaseDate?: unknown; minimumOsVersion?: unknown };
export function mustUpdate(s: Listing | undefined, installed: string | null, os: string, now: number): boolean {
  if (!installed || typeof s?.version !== "string" || typeof s.currentVersionReleaseDate !== "string" || typeof s.minimumOsVersion !== "string") return false;
  const since = now - Date.parse(s.currentVersionReleaseDate);
  return later(s.version, installed) && since >= SETTLED_MS && !later(s.minimumOsVersion, os);
}

function installedVersion(): string | null {
  try {
    return requireOptionalNativeModule<{ nativeApplicationVersion?: string | null }>("ExpoApplication")?.nativeApplicationVersion ?? null;
  } catch {
    return null;
  }
}

/* Never throws, and false whenever it is not sure. */
export async function updateDue(now = Date.now()): Promise<boolean> {
  if (Platform.OS !== "ios" || newBuild()) return false;
  const stop = new AbortController();
  const id = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    const r = await fetch(`${LOOKUP}&t=${Math.floor(now / 600_000)}`, { signal: stop.signal });
    if (!r.ok) return false;
    const { results } = (await r.json()) as { results?: Listing[] };
    return mustUpdate(results?.[0], installedVersion(), String(Platform.Version), now);
  } catch {
    return false;
  } finally {
    clearTimeout(id);
  }
}

export function openStore(): void {
  Linking.openURL(`itms-apps://${PAGE}`).catch(() => Linking.openURL(`https://${PAGE}`).catch(() => {}));
}
