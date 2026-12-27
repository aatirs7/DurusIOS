import { fireEvent, render, screen } from "@testing-library/react-native";

import { nextStep } from "@/state/prefs";

import { QuickBar, layerWidth } from "./QuickBar";

describe("QuickBar", () => {
  it("the button steps translation, transliteration by word, meaning by word, Arabic alone, and round", () => {
    expect(nextStep("translation")).toBe("transliteration");
    expect(nextStep("transliteration")).toBe("words");
    expect(nextStep("words")).toBe("arabic");
    expect(nextStep("arabic")).toBe("translation");
  });

  it("the translation button keeps its 150 points where the bar fits, and narrows only where it would run off the screen", () => {
    /* With Recite and Reveal the rest of the bar is about 220 points. */
    expect(layerWidth(430, 370, 150)).toBe(150);
    expect(layerWidth(393, 370, 150)).toBe(150);
    expect(layerWidth(390, 370, 150)).toBe(150);
    /* 375 wide: 375 - 16 - 220 = 139, and measured again at 139 it stays there. */
    expect(layerWidth(375, 370, 150)).toBe(139);
    expect(layerWidth(375, 359, 139)).toBe(139);
    /* Never narrower than its least. */
    expect(layerWidth(320, 370, 150)).toBe(96);
  });

  it("the page button works with the translation on (owner, 17 Dec)", async () => {
    const onFlow = jest.fn();
    await render(<QuickBar view="translation" onView={() => {}} showViews flow={false} onFlow={onFlow} folded={false} onFold={() => {}} />);
    await fireEvent.press(screen.getByLabelText("Ayah by ayah. Tap for the flowing page"));
    expect(onFlow).toHaveBeenCalled();
  });

  it("on the flowing page, Translate reads as off and brings the translation", async () => {
    const onView = jest.fn();
    await render(<QuickBar view="transliteration" onView={onView} showViews flow onFlow={() => {}} folded={false} onFold={() => {}} />);
    await fireEvent.press(screen.getByLabelText("Arabic only. Tap for translation"));
    expect(onView).toHaveBeenCalledWith("translation");
  });
});
