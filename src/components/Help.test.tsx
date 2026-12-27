import { render } from "@testing-library/react-native";
import { Platform } from "react-native";
import Svg from "react-native-svg";

import { SvgArabic } from "./Help";

const os = Platform.OS;
afterEach(() => {
  Platform.OS = os;
});

/* Every drawn piece that carries a width for the system to lay the word out in. */
const widths = (node: unknown): unknown[] => {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(widths);
  const n = node as { props?: { inlineSize?: unknown; content?: unknown }; children?: unknown };
  return [...(n.props?.inlineSize != null ? [n.props] : []), ...widths(n.children)];
};

it("gives Android the width on the piece that holds the letters, and iPhone none", async () => {
  Platform.OS = "android";
  const a = await render(<Svg><SvgArabic x={100} y={50}>بَيْت</SvgArabic></Svg>);
  expect(widths(a.toJSON())).toEqual([expect.objectContaining({ content: "بَيْت", inlineSize: 200 })]);
  Platform.OS = "ios";
  const i = await render(<Svg><SvgArabic x={100} y={50}>بَيْت</SvgArabic></Svg>);
  expect(widths(i.toJSON())).toEqual([]);
});
