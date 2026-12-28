import { act, render } from "@testing-library/react-native";
import { useEffect } from "react";
import { Platform, Text } from "react-native";

import { OneRoot } from "./OneRoot";
import { fromTop } from "@/lib/windowTop";

/* Fails as the account provider does when a second one is there. */
let there = 0;
let most = 0;
function Single({ name }: { name: string }) {
  useEffect(() => {
    there += 1;
    most = Math.max(most, there);
    return () => {
      there -= 1;
    };
  }, []);
  return <Text>{name}</Text>;
}

const os = Platform.OS;
beforeEach(() => {
  there = 0;
  most = 0;
});
afterEach(() => {
  Platform.OS = os;
});

it("on Android, a new window waits until the old one has gone", async () => {
  Platform.OS = "android";
  const old = await render(<OneRoot><Single name="old" /></OneRoot>);
  expect(old.getByText("old")).toBeTruthy();
  const now = await render(<OneRoot><Single name="new" /></OneRoot>);
  await act(async () => undefined);
  /* The older one stepped aside by itself; its window closing later changes nothing. */
  expect(old.queryByText("old")).toBeNull();
  expect(now.getByText("new")).toBeTruthy();
  await old.unmount();
  expect(now.getByText("new")).toBeTruthy();
  expect(most).toBe(1);
  await now.unmount();
  const again = await render(<OneRoot><Single name="again" /></OneRoot>);
  expect(again.getByText("again")).toBeTruthy();
  await again.unmount();
});

it("on iPhone, nothing waits", async () => {
  Platform.OS = "ios";
  const a = await render(<OneRoot><Single name="a" /></OneRoot>);
  expect(a.getByText("a")).toBeTruthy();
});

it("counts from the window's top on both phones", () => {
  Platform.OS = "ios";
  expect(fromTop(100, 50)).toBe(100);
  Platform.OS = "android";
  expect(fromTop(100, 50)).toBe(150);
});
