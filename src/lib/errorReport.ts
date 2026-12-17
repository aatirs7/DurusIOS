import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";

/*
  Error reports: when something in the app breaks on someone's phone, a short
  report goes to the Durus server (durus-web app/api/v1/errors), so it is seen
  and fixed before it becomes a review (owner, 14 Dec).

  JavaScript errors only. Native crashes still reach App Store Connect through
  Apple. Nothing about the person is sent: no account, profile, device id,
  search text or screen contents. Only what broke, where in the code, and
  which build and update was running (the server also blanks anything that
  looks like an email or a long number).

  Never throws and never waits: a report that cannot be sent is dropped. The
  same error is sent once a session, and at most a few a session. A fatal
  error is also kept on the phone, since the app may close before it is sent,
  and goes out on the next launch.
*/
const API = process.env.EXPO_PUBLIC_QURAN_API ?? "";
const KEY = process.env.EXPO_PUBLIC_DURUS_KEY ?? "";
const PENDING_KEY = "durus:error-pending";
const MAX_PER_SESSION = 8;

type Report = { name: string; message: string; stack: string; fatal: boolean; where: string; build: string; update: string; os: string };

const seen = new Set<string>();
let sent = 0;

export function build(): string {
  try {
    return requireOptionalNativeModule<{ nativeBuildVersion?: string | null }>("ExpoApplication")?.nativeBuildVersion ?? "dev";
  } catch {
    return "unknown";
  }
}
export function update(): string {
  try {
    const U: typeof import("expo-updates") = require("expo-updates");
    return U.isEmbeddedLaunch || !U.updateId ? "built in" : U.updateId;
  } catch {
    return "unknown";
  }
}

export function toReport(err: unknown, where: string, fatal: boolean): Report {
  const e = err instanceof Error ? err : new Error(typeof err === "string" ? err : "Unknown error");
  return {
    name: String(e.name || "Error").slice(0, 120),
    message: String(e.message ?? "").slice(0, 600),
    stack: String(e.stack ?? "").slice(0, 3000),
    fatal,
    where,
    build: build(),
    update: update(),
    os: `${Platform.OS} ${String(Platform.Version)}`,
  };
}

function post(r: Report): Promise<boolean> {
  if (!API || (typeof __DEV__ !== "undefined" && __DEV__)) return Promise.resolve(false);
  return fetch(`${API.replace(/\/$/, "")}/errors`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(KEY ? { "x-durus-key": KEY } : {}) },
    body: JSON.stringify(r),
  })
    .then((res) => res.ok)
    .catch(() => false);
}

/* Sends one error report, quietly. */
export function reportError(err: unknown, where: string, fatal = false): void {
  try {
    const r = toReport(err, where, fatal);
    const id = `${r.name}|${r.message}|${r.stack.split("\n")[1] ?? ""}`;
    if (seen.has(id) || sent >= MAX_PER_SESSION) return;
    seen.add(id);
    sent += 1;
    if (fatal) AsyncStorage.setItem(PENDING_KEY, JSON.stringify(r)).catch(() => {});
    void post(r).then((ok) => {
      if (ok && fatal) AsyncStorage.removeItem(PENDING_KEY).catch(() => {});
    });
  } catch {
    /* Reporting must never break anything. */
  }
}

/* Sends a fatal report kept from the last run, if there is one. */
export async function flushPendingError(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    if (!raw) return;
    if (await post(JSON.parse(raw) as Report)) await AsyncStorage.removeItem(PENDING_KEY);
  } catch {
    /* Tried again next launch. */
  }
}

/*
  Reports every uncaught JavaScript error, then hands it to the handler that
  was there before (React Native's own), so nothing else changes. Once.
*/
let installed = false;
export function installErrorReporting(): void {
  if (installed) return;
  installed = true;
  const EU = (globalThis as { ErrorUtils?: { getGlobalHandler: () => (e: unknown, fatal?: boolean) => void; setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void } }).ErrorUtils;
  if (EU) {
    const previous = EU.getGlobalHandler();
    EU.setGlobalHandler((e, fatal) => {
      reportError(e, "global", !!fatal);
      previous(e, fatal);
    });
  }
  void flushPendingError();
}
