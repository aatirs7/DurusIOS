import Svg, { Path } from "react-native-svg";

/* The bookmark the reader draws (src/components/AyahZoom.tsx): hollow, or filled when the ayah is kept. */
export const BOOKMARK_PATH = "M6.5 3.5h11v17l-5.5-4-5.5 4z";

export function BookmarkGlyph({ color, filled = false, size = 16, stroke = 1.8 }: { color: string; filled?: boolean; size?: number; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={BOOKMARK_PATH} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" fill={filled ? color : "none"} />
    </Svg>
  );
}
