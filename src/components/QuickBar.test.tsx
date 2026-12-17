import { fireEvent, render, screen } from "@testing-library/react-native";

import { QuickBar } from "./QuickBar";

describe("QuickBar layers", () => {
  it("one button steps to the next layer, word by word after the translation", async () => {
    const onView = jest.fn();
    await render(<QuickBar view="translation" onView={onView} showViews flow={false} onFlow={() => {}} folded={false} onFold={() => {}} />);
    await fireEvent.press(screen.getByLabelText("Translation. Tap for the next layer"));
    expect(onView).toHaveBeenCalledWith("wordTranslation");
  });

  it("the page button works with a layer on (owner, 17 Dec)", async () => {
    const onFlow = jest.fn();
    await render(<QuickBar view="translation" onView={() => {}} showViews flow={false} onFlow={onFlow} folded={false} onFold={() => {}} />);
    await fireEvent.press(screen.getByLabelText("Page view. Tap for the mushaf pages"));
    expect(onFlow).toHaveBeenCalled();
  });

  it("with layers ticked together, the button turns them all on and off", async () => {
    const onView = jest.fn();
    const bar = (view: "arabic" | "wordTranslation") => (
      <QuickBar view={view} together={["wordTranslation", "translation"]} onView={onView} showViews flow={false} onFlow={() => {}} folded={false} onFold={() => {}} />
    );
    const r = await render(bar("wordTranslation"));
    expect(screen.getByText("2 layers")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("2 layers. Tap for Arabic only"));
    expect(onView).toHaveBeenLastCalledWith("arabic");
    await r.rerender(bar("arabic"));
    await fireEvent.press(screen.getByLabelText("Arabic only. Tap for your 2 layers"));
    expect(onView).toHaveBeenLastCalledWith("wordTranslation");
  });
});
