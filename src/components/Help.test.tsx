import { render } from "@testing-library/react-native";
import { Platform } from "react-native";
import Svg, { G } from "react-native-svg";

import { ArabicOver, SLIDES, SvgArabic } from "./Help";
import { THEMES } from "@/theme/tokens";

const os = Platform.OS;
afterEach(() => {
  Platform.OS = os;
});

const art = (
  <>
    <SvgArabic x={100} y={50} fontSize={30} fill="navy">بَيْت</SvgArabic>
    <G>
      {[20, 60].map((x) => (
        <SvgArabic key={x} x={x} y={80} fontSize={14} fill="navy">قَلَم</SvgArabic>
      ))}
    </G>
  </>
);

it("sets a picture's Arabic as the app's own text on Android, and in the picture on iPhone", async () => {
  Platform.OS = "android";
  const over = await render(<ArabicOver art={art} />);
  /* Hidden from the screen reader: the line under the picture says it all. */
  expect(over.getAllByText("بَيْت", { includeHiddenElements: true })).toHaveLength(1);
  expect(over.getAllByText("قَلَم", { includeHiddenElements: true })).toHaveLength(2);
  const drawn = await render(<Svg>{art}</Svg>);
  expect(JSON.stringify(drawn.toJSON())).not.toContain("بَيْت");

  Platform.OS = "ios";
  expect((await render(<ArabicOver art={art} />)).toJSON()).toBeNull();
  expect(JSON.stringify((await render(<Svg>{art}</Svg>)).toJSON())).toContain("بَيْت");
});

it("sets each case ending on its dotted circle as one word on Android", async () => {
  Platform.OS = "android";
  const over = await render(<ArabicOver art={SLIDES.cases.slides[1].art(THEMES.light)} />);
  for (const mark of ["\u064e", "\u064f", "\u0650", "\u064b"]) {
    expect(over.getAllByText(`\u25cc${mark}`, { includeHiddenElements: true })).toHaveLength(1);
  }
});
