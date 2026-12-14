import { render, renderHook, screen } from "@testing-library/react-native";

import { Breath } from "@/components/Breath";
import { ThemeToggle } from "@/components/ThemeToggle";
import { FLAKES, GROUND_SKY, WINTER_ON } from "@/components/Winter";
import { nextLook, useThemeChoice } from "@/state/theme";
import { FLOWER_SKY, THEMES, WINTER } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

jest.mock("expo-router", () => ({ usePathname: () => "/home" }));

/* The Flower theme (owner, 14 Dec): a real third palette, the garden behind Breath, and the corner glyph walking Flower, Light, Dark. */
describe("flower theme", () => {
  afterEach(() => useThemeChoice.setState({ choice: "system" }));

  it("walks flower, dark, light and round again", () => {
    expect(nextLook("flower")).toBe("dark");
    expect(nextLook("dark")).toBe("light");
    expect(nextLook("light")).toBe("flower");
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

  it("snows in winter, and blooms as before with winter off", async () => {
    useThemeChoice.setState({ choice: "flower" });
    await render(<Breath />);
    if (WINTER_ON) {
      expect(GROUND_SKY).toBe(WINTER.sky);
      expect(screen.getAllByTestId("winter-flake")).toHaveLength(FLAKES);
      expect(screen.getByTestId("winter-drift")).toBeTruthy();
    } else {
      expect(GROUND_SKY).toBe(FLOWER_SKY);
      expect(screen.queryByTestId("winter-drift")).toBeNull();
    }
  });

  it("keeps calm screens free of falling snow", async () => {
    useThemeChoice.setState({ choice: "flower" });
    await render(<Breath calm />);
    expect(screen.queryByTestId("winter-flake")).toBeNull();
    expect(screen.queryByTestId("winter-drift")).toBeNull();
  });

  it("offers the next look in the corner", async () => {
    useThemeChoice.setState({ choice: "flower" });
    await render(<ThemeToggle />);
    expect(screen.getByLabelText("Switch to Dark")).toBeTruthy();
  });
});
