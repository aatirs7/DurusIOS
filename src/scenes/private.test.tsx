import { cleanup, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { knownLooks, useExtras } from "@/state/extras";
import { nextLook, nextStop, useThemeChoice } from "@/state/theme";
import { PRIVATE_KEYS, THEMES } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

import { PrivateLooks } from "./PrivateLooks";

function Key() {
  const theme = useTheme();
  return <Text testID="key">{theme.key}</Text>;
}

describe("the private looks", () => {
  beforeEach(() => {
    useExtras.setState({ looks: [] });
    useThemeChoice.setState({ choice: "flower", privateLook: null });
  });

  it("change nothing for an account without them", async () => {
    for (const k of ["flower", "dark", "light"] as const) expect(nextStop(k, [])).toBe(nextLook(k));
    await render(<PrivateLooks />);
    expect(screen.queryByTestId("private-looks")).toBeNull();
    await cleanup();
    /* Even a stored private look is not worn without the unlock. */
    useThemeChoice.setState({ choice: "dark", privateLook: "princess" });
    await render(<Key />);
    expect(screen.getByTestId("key").props.children).toBe("dark");
    await cleanup();
  });

  it("are worn, and walked by the corner glyph, once unlocked", async () => {
    useExtras.setState({ looks: [...PRIVATE_KEYS] });
    useThemeChoice.getState().setPrivateLook("moonlit");
    await render(<Key />);
    expect(screen.getByTestId("key").props.children).toBe("moonlit");
    await cleanup();
    /* The stored choice stays one every build knows. */
    expect(useThemeChoice.getState().choice).toBe("dark");
    const walk = ["flower"];
    for (let i = 0; i < PRIVATE_KEYS.length + 3; i++) walk.push(nextStop(walk[walk.length - 1] as never, PRIVATE_KEYS));
    expect(walk).toEqual(["flower", "dark", "light", ...PRIVATE_KEYS, "flower"]);
    /* Picking a plain look takes the private one off. */
    useThemeChoice.getState().setChoice("light");
    await render(<Key />);
    expect(screen.getByTestId("key").props.children).toBe("light");
    await cleanup();
  });

  it("take only names this build can draw from the server", () => {
    expect(knownLooks(["rose", "nonsense", "princess"])).toEqual(["princess", "rose"]);
    expect(knownLooks("rose")).toEqual([]);
    for (const k of PRIVATE_KEYS) expect(THEMES[k].ground).toBe("scene");
  });
});
