import { render, renderHook, screen } from "@testing-library/react-native";

import { Breath } from "@/components/Breath";
import { ThemeToggle } from "@/components/ThemeToggle";
import { nextLook, useThemeChoice } from "@/state/theme";
import { THEMES } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

jest.mock("expo-router", () => ({ usePathname: () => "/home" }));

/* The Flower theme (owner, 14 Dec): a real third palette, the garden behind Breath, and the corner glyph walking Flower, Light, Dark. */
describe("flower theme", () => {
  afterEach(() => useThemeChoice.setState({ choice: "system" }));

  it("walks flower, light, dark and round again", () => {
    expect(nextLook("flower")).toBe("light");
    expect(nextLook("light")).toBe("dark");
    expect(nextLook("dark")).toBe("flower");
  });

  it("is its own palette, light to the system", async () => {
    useThemeChoice.setState({ choice: "flower" });
    const { result } = await renderHook(() => useTheme());
    expect(result.current.key).toBe("flower");
    expect(result.current.dark).toBe(false);
    expect(result.current.colors).toBe(THEMES.flower.colors);
  });

  it("draws the garden where Breath breathes", async () => {
    useThemeChoice.setState({ choice: "flower" });
    await render(<Breath />);
    await render(<Breath calm />);
  });

  it("offers the next look in the corner", async () => {
    useThemeChoice.setState({ choice: "flower" });
    await render(<ThemeToggle />);
    expect(screen.getByLabelText("Switch to Light")).toBeTruthy();
  });
});
