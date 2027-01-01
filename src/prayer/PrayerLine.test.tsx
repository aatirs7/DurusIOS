import { act, fireEvent, render, waitFor } from "@testing-library/react-native";

const mockLocate = jest.fn();
const mockPush = jest.fn();
jest.mock("./location", () => ({ canLocate: () => true, locate: () => mockLocate() }));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: (f: () => void) => jest.requireActual("react").useEffect(f, [f]),
}));

import { usePrayer } from "@/state/prayer";

import { PrayerLine } from "./PrayerLine";

const place = { lat: 41.88, lng: -87.63, name: "Chicago", country: "US" };
beforeEach(() => {
  mockLocate.mockReset();
  mockPush.mockReset();
  usePrayer.setState({ place: null, _hydrated: true });
});

it("finds the place by itself, and shows the next prayer with the Qibla", async () => {
  mockLocate.mockResolvedValue({ place });
  const v = await render(<PrayerLine />);
  expect(v.queryByText("Show prayer times")).toBeNull();
  await waitFor(() => v.getByText(/Chicago/));
  expect(mockLocate).toHaveBeenCalledTimes(1);
  await fireEvent.press(v.getByLabelText("Find the Qibla"));
  expect(mockPush).toHaveBeenCalledWith("/qibla");
});

it("asks for nothing when it already knows the place, or has not read what is kept yet", async () => {
  usePrayer.setState({ place });
  const v = await render(<PrayerLine />);
  await v.unmount();
  usePrayer.setState({ place: null, _hydrated: false });
  await render(<PrayerLine />);
  await act(async () => {});
  expect(mockLocate).not.toHaveBeenCalled();
});

it("says so when location is off, and does not ask over and over", async () => {
  mockLocate.mockResolvedValue({ error: "denied" });
  const v = await render(<PrayerLine />);
  await waitFor(() => v.getByText("Turn on location in Settings for prayer times"));
  expect(mockLocate).toHaveBeenCalledTimes(1);
  v.getByLabelText("Find the Qibla");
});
