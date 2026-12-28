import { render } from "@testing-library/react-native";
import { Platform } from "react-native";

import { Arabic } from "@/components/Arabic";
import { Text } from "@/components/Text";
import { FONTS } from "@/theme/typography";

const quran = { fontFamily: FONTS.quran, fontSize: 30, lineHeight: 56 };
const os = Platform.OS;
const on = (x: string) => Object.defineProperty(Platform, "OS", { value: x, configurable: true });
afterEach(() => on(os));
const drawn = async (el: React.ReactElement) => JSON.stringify((await render(el)).toJSON());

it("draws the words alone on iPhone", async () => {
  on("ios");
  expect(await drawn(<Text style={quran}>قلوبهم</Text>)).not.toContain("\\n");
  expect(await drawn(<Arabic style={quran}>قلوبهم</Arabic>)).not.toContain("\\n");
});

it("adds one empty line on Android, once, and never to English", async () => {
  on("android");
  const nested = await drawn(
    <Text style={quran}>
      <Text style={quran}>قلوبهم</Text>
    </Text>,
  );
  expect(nested.split("\\n").length).toBe(2);
  expect((await drawn(<Arabic style={quran}>قلوبهم</Arabic>)).split("\\n").length).toBe(2);
  expect(await drawn(<Text>Hearts</Text>)).not.toContain("\\n");
  expect(await drawn(<Text numberOfLines={1} style={quran}>قلوبهم</Text>)).not.toContain("\\n");
});
