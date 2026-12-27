import { cleanup, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { Breath } from "@/components/Breath";
import { FlowerOnly } from "@/components/FlowerGround";
import { Text } from "@/components/Text";
import { useExtras } from "@/state/extras";
import { useThemeChoice } from "@/state/theme";
import { PRIVATE_KEYS, THEMES } from "@/theme/tokens";

/* Owner, 26 Dec: words on every look must be easy to read, "don't change the original 3". */

const inkOf = () => StyleSheet.flatten(screen.getByTestId("t").props.style).color;
const bare = (
  <Text bare color="inkSoft" testID="t">
    words
  </Text>
);

describe("words over a look's picture", () => {
  beforeEach(() => {
    useExtras.setState({ looks: [...PRIVATE_KEYS] });
    useThemeChoice.setState({ choice: "flower", privateLook: null });
  });

  it.each(["light", "dark", "flower"] as const)("leave %s as it was", async (k) => {
    useThemeChoice.setState({ choice: k, privateLook: null });
    await render(<Breath words="page" />);
    expect(screen.queryByTestId("words-page", { includeHiddenElements: true })).toBeNull();
    await cleanup();
    await render(<FlowerOnly />);
    expect(screen.queryByTestId("words-page", { includeHiddenElements: true })).toBeNull();
    await cleanup();
    await render(bare);
    expect(inkOf()).toBe(THEMES[k].colors.inkSoft);
  });

  it.each(PRIVATE_KEYS)("are softened under and drawn in full ink on %s", async (k) => {
    useThemeChoice.getState().setPrivateLook(k);
    await render(<FlowerOnly />);
    expect(screen.getByTestId("words-page", { includeHiddenElements: true })).toBeTruthy();
    await cleanup();
    await render(<Breath words="top" />);
    expect(screen.getByTestId("words-top", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId("words-page", { includeHiddenElements: true })).toBeNull();
    await cleanup();
    await render(bare);
    expect(inkOf()).toBe(THEMES[k].colors.ink);
  });
});
