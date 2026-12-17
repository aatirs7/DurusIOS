import { fireEvent, render, screen } from "@testing-library/react-native";
import { ActionSheetIOS } from "react-native";

import { QuickBar } from "./QuickBar";

describe("QuickBar layers", () => {
  it("opens the layers by name, word by word among them, and picks one", async () => {
    const sheet = jest.spyOn(ActionSheetIOS, "showActionSheetWithOptions").mockImplementation((_o, done) => done(2));
    const onView = jest.fn();
    await render(<QuickBar view="arabic" onView={onView} showViews flow={false} onFlow={() => {}} folded={false} onFold={() => {}} />);
    await fireEvent.press(screen.getByLabelText("Arabic only. Choose translation or word by word"));
    const opts = sheet.mock.calls[0][0].options;
    expect(opts).toContain("Word by word: meaning under each word");
    expect(opts[0]).toBe("Arabic only  ✓");
    expect(onView).toHaveBeenCalledWith("wordTranslation");
  });
});
