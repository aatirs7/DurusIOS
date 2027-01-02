import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { NewsFilm } from "./News";

/* The translation page is heard, not drawn (owner, 1 Jan: "I'm not hearing anything"). */

const mockPlay = jest.fn();
const mockStop = jest.fn();
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock("@/quran/listen", () => ({ canListen: () => true, standIn: async () => "stand-in" }));
jest.mock("@/quran/remote", () => ({ ayahAudioUrl: async () => "arabic.mp3" }));
jest.mock("@/quran/spoken", () => ({ spokenVoices: async () => [], spokenVoice: async () => ({ id: "en" }), spokenUrl: () => "english.mp3" }));
jest.mock("@/lib/recitation", () => ({ useRecitation: () => null, playRecitation: (...a: unknown[]) => mockPlay(...a), stopRecitation: () => mockStop() }));

it("plays the ayah then its meaning, and the ayah alone with Translation off", async () => {
  await render(<NewsFilm onDone={() => {}} />);
  await act(async () => void fireEvent(screen.getByTestId("news-art"), "layout", { nativeEvent: { layout: { width: 375, height: 480, x: 0, y: 0 } } }));
  await fireEvent.press(screen.getByLabelText("Next"));
  await fireEvent.press(screen.getByLabelText("Listen"));
  const [mode, surah, from, last, source, extras] = mockPlay.mock.calls[0];
  expect([mode, surah, from, last]).toEqual(["ayah", 94, 5, 5]);
  expect(await source(5)).toBe("arabic.mp3");
  expect(await extras.after(5)).toBe("english.mp3");
  await fireEvent.press(screen.getByLabelText("Translation"));
  expect(mockPlay).toHaveBeenCalledTimes(2);
  expect(await mockPlay.mock.calls[1][5].after(5)).toBeNull();
  await fireEvent.press(screen.getByLabelText("Next"));
  expect(mockStop).toHaveBeenCalled();
});
