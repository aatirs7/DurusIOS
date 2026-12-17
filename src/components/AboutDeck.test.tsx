import { fireEvent, render, screen } from "@testing-library/react-native";

import { AboutDeck, type AboutCard } from "./AboutDeck";

/* One card a topic: a tap reads on, the left edge goes back (owner, 17 Dec). */
const colors = { page: "#ffffff", ink: "#000000", soft: "#666666", rule: "#dddddd", accent: "#1e356f", dark: false };
const cards: AboutCard[] = [
  { look: { kind: "icon", d: "M0 0" }, label: "Why", texts: ["One.", "Two.", "Three."] },
  { look: { kind: "icon", d: "M0 0" }, label: "When", texts: ["Early."] },
];
const tap = (x: number) => fireEvent.press(screen.getByTestId("about-topic"), { nativeEvent: { locationX: x } });
const reading = () => screen.getByTestId("about-topic").props.accessibilityLabel;

it("reads a topic a tap at a time and goes back from the left", async () => {
  await render(<AboutDeck cards={cards} last={7} colors={colors} onAyah={() => {}} />);
  expect(reading()).toBe("Why, part 1 of 3. One.");
  await tap(5);
  expect(reading()).toBe("Why, part 1 of 3. One.");
  await tap(400);
  await tap(400);
  expect(reading()).toBe("Why, part 3 of 3. Three.");
  await tap(5);
  expect(reading()).toBe("Why, part 2 of 3. Two.");
  await tap(400);
  await tap(400);
  expect(screen.getByLabelText("Card 2 of 2")).toBeTruthy();
});
