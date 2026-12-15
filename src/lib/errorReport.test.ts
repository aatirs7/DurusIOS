import { installErrorReporting, reportError, toReport } from "./errorReport";

describe("error reports", () => {
  it("keeps only what broke and which build, cut short", () => {
    const r = toReport(new TypeError("x".repeat(1000)), "global", true);
    expect(r.name).toBe("TypeError");
    expect(r.message.length).toBe(600);
    expect(r.fatal).toBe(true);
    expect(Object.keys(r).sort()).toEqual(["build", "fatal", "message", "name", "os", "stack", "update", "where"]);
  });

  it("turns anything thrown into a report", () => {
    expect(toReport("boom", "screen", false).message).toBe("boom");
    expect(toReport(null, "screen", false).name).toBe("Error");
  });

  it("never throws", () => {
    expect(() => reportError(undefined, "screen")).not.toThrow();
  });

  it("still hands the error to React Native's own handler", () => {
    const previous = jest.fn();
    let current: (e: unknown, fatal?: boolean) => void = previous;
    (globalThis as { ErrorUtils?: unknown }).ErrorUtils = {
      getGlobalHandler: () => current,
      setGlobalHandler: (h: typeof current) => (current = h),
    };
    installErrorReporting();
    const err = new Error("x");
    current(err, true);
    expect(previous).toHaveBeenCalledWith(err, true);
  });
});
