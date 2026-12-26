import Svg, { Path } from "react-native-svg";

/* A pin, for the place pinned in a surah (owner, 25 Dec): outlined, or filled. */
export function PinGlyph({ color, filled, size = 18 }: { color: string; filled: boolean; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M9 3.5h6l-1 6.5 3.5 3.5h-11L10 10z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" fill={filled ? color : "none"} />
      <Path d="M12 13.5v7" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}
