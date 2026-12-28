import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { Switch } from "./Switch";

it("sits in the middle of its row, not at the top where React Native puts it", async () => {
  await render(<Switch value accessibilityLabel="Haptics" />);
  expect(StyleSheet.flatten(screen.getByLabelText("Haptics").props.style).alignSelf).toBe("center");
});
