import { fireEvent, render, screen } from "@testing-library/react-native";

import { QuickBar, nextLayer } from "./QuickBar";

describe("QuickBar", () => {
  it("the button steps translation, transliteration added, Arabic alone, and round", () => {
    expect(nextLayer("translation")).toBe("transliteration");
    expect(nextLayer("transliteration")).toBe("arabic");
    expect(nextLayer("arabic")).toBe("translation");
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
    await fireEvent.press(screen.getByText("Translate"));
    expect(onView).toHaveBeenCalledWith("translation");
  });
});
