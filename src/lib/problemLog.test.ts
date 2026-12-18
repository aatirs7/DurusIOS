import AsyncStorage from "@react-native-async-storage/async-storage";

import { formatReport, installProblemLog, note, noteError, problemEvents, problemReport, resetProblemLog, sessionBeat, sessionEnded, sessionStarted, settled, tidy, uncleanExit } from "./problemLog";

/*
  The problem log: kept on the phone, survives a close, sends nothing, and
  says so when a recitation was still running the last time the app closed.
*/

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  await settled();
};

beforeEach(async () => {
  resetProblemLog();
  await AsyncStorage.clear();
  (globalThis as { fetch?: unknown }).fetch = jest.fn();
});

it("keeps events through a restart, the newest hundred or so", async () => {
  for (let i = 0; i < 130; i++) note("recite:stall", { why: "silent", i });
  await flush();
  resetProblemLog();
  note("after");
  await flush();
  const list = problemEvents();
  expect(list).toHaveLength(120);
  expect(list[list.length - 1].k).toBe("after");
  expect(list[list.length - 2].d).toEqual({ why: "silent", i: 129 });
});

it("blanks emails and long numbers, and keeps text short", () => {
  expect(tidy("mail me at someone@example.com or 00447700900123")).toBe("mail me at [email] or [number]");
  expect(tidy("x".repeat(500))).toHaveLength(200);
});

it("logs an error with where it was, never sending it", async () => {
  noteError(new TypeError("undefined is not a function"), "promise");
  await flush();
  expect(problemEvents()[0]).toMatchObject({ k: "error", d: { where: "promise", name: "TypeError", message: "undefined is not a function" } });
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

it("finds a recitation left running at the last close and logs it as a likely freeze", async () => {
  sessionStarted(67, "test");
  sessionBeat(0.4, 3);
  await flush();
  /* Closed without stopping: the next launch. */
  resetProblemLog();
  installProblemLog();
  await flush();
  const e = problemEvents().find((x) => x.k === "recite:unclean-exit");
  expect(e?.d).toMatchObject({ surah: 67, mode: "test", rtf: 0.4, behind: 3, likely: "freeze or force close while reciting" });
  expect(await AsyncStorage.getItem("durus:recite-running")).toBeNull();
});

it("says nothing after a recitation that stopped cleanly", async () => {
  sessionStarted(1, "along");
  sessionEnded();
  await flush();
  resetProblemLog();
  installProblemLog();
  await flush();
  expect(problemEvents().some((x) => x.k === "recite:unclean-exit")).toBe(false);
});

it("tells a close in the background from one in front", () => {
  const flag = { start: 1000, beat: 61_000, surah: 2, mode: "along", app: "background" };
  expect(uncleanExit(flag, 100_000)?.d).toMatchObject({ likely: "closed in the background while reciting", ranS: 60, agoS: 39 });
  expect(uncleanExit(null, 1)).toBeNull();
});

it("reads as plain text for the share sheet", async () => {
  const text = formatReport([{ t: new Date(2026, 11, 18, 9, 5, 7).getTime(), k: "recite:stall", d: { why: "silent", quietS: 6.1 } }], new Date(2026, 11, 18, 9, 6, 0).getTime(), "Build 20");
  expect(text).toBe("Durus problem report\nBuild 20\nMade 2026-12-18 09:06:00\n\n2026-12-18 09:05:07  recite:stall  why=silent  quietS=6.1");
  expect(await problemReport()).toContain("Nothing logged.");
});
