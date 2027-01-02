import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { WIDGET_SKIES } from "@/theme/tokens";

import { FeedbackForm, type FeedbackColors } from "./FeedbackForm";

/* Writing to Durus from inside the app: sent when it arrived, and the words kept when it did not. */

const mockSend = jest.fn();
jest.mock("@/lib/feedback", () => ({ FEEDBACK_MOST: 2000, sendFeedback: (...a: unknown[]) => mockSend(...a) }));

const ink = WIDGET_SKIES[0].ink;
const colors: FeedbackColors = { ink, soft: ink, field: ink, rule: ink, button: ink, buttonInk: ink };
const box = () => screen.getByPlaceholderText("What happened…");

beforeEach(() => mockSend.mockReset());

it("sends what was written, and says thank you", async () => {
  mockSend.mockResolvedValue(true);
  const done = jest.fn();
  await render(<FeedbackForm kind="problem" colors={colors} onDone={done} />);
  await fireEvent.press(screen.getByLabelText("Send"));
  expect(mockSend).not.toHaveBeenCalled();
  await fireEvent.changeText(box(), "It froze");
  await act(async () => void fireEvent.press(screen.getByLabelText("Send")));
  expect(mockSend).toHaveBeenCalledWith("problem", "It froze");
  expect(screen.getByText("Thank you")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Done"));
  expect(done).toHaveBeenCalled();
});

it("keeps the words when it did not go through", async () => {
  mockSend.mockResolvedValue(false);
  await render(<FeedbackForm kind="problem" colors={colors} onDone={() => {}} />);
  await fireEvent.changeText(box(), "It froze");
  await act(async () => void fireEvent.press(screen.getByLabelText("Send")));
  expect(screen.getByText(/did not go through/)).toBeTruthy();
  expect(box().props.value).toBe("It froze");
});
