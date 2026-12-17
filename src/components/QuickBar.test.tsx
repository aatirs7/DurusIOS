import { fireEvent, render, screen } from "@testing-library/react-native";

import { QuickBar } from "./QuickBar";

describe("QuickBar layers", () => {
  it("one button steps to the next layer, word by word after the translation", async () => {
    const onView = jest.fn();
    await render(<QuickBar view="translation" onView={onView} showViews flow={false} onFlow={() => {}} folded={false} onFold={() => {}} />);
    await fireEvent.press(screen.getByLabelText("Translation. Tap for the next layer"));
    expect(onView).toHaveBeenCalledWith("wordTranslation");
  });
});
