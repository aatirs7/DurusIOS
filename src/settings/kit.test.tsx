import { render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { Text } from "@/components/Text";
import { useThemeChoice } from "@/state/theme";
import { useExtras } from "@/state/extras";
import { PRIVATE_KEYS } from "@/theme/tokens";

import { SettingsPage } from "./kit";

/* Settings must be readable in every look: no scenery behind the words, and a wash of the look's own color (owner, 26 Dec). */
const mockScenery = jest.fn((_look: string) => null);
jest.mock("@/data/client", () => ({ db: {} }));
jest.mock("@/data/reminders", () => ({ syncReminders: jest.fn() }));
jest.mock("@/data/settings", () => ({ getSettingsFor: jest.fn(), updateSettings: jest.fn() }));
jest.mock("@/sync/engine", () => ({ pendingCount: () => 0 }));
jest.mock("expo-router", () => ({ useRouter: () => ({}), useFocusEffect: jest.fn() }));
jest.mock("@/scenes", () => {
  const { PRIVATE_KEYS: keys } = jest.requireActual("@/theme/tokens");
  return { SCENES: Object.fromEntries(keys.map((k: string) => [k, { Scenery: () => mockScenery(k), Drift: () => mockScenery(k), Icon: () => null }])) };
});

it.each(PRIVATE_KEYS)("%s: the hub has the plain sky and the wash, no scenery", async (look) => {
  useExtras.setState({ looks: [look] });
  useThemeChoice.setState({ privateLook: look });
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 59, bottom: 34, left: 0, right: 0 } }}>
      <SettingsPage title="Settings" fallback="/today" hub>
        <Text>Match the phone</Text>
      </SettingsPage>
    </SafeAreaProvider>,
  );
  expect(screen.getByTestId(`scene-${look}`, { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByTestId("settings-wash", { includeHiddenElements: true })).toBeTruthy();
  expect(mockScenery).not.toHaveBeenCalled();
});
