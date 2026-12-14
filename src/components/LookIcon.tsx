import Svg, { Circle, Ellipse, Path } from "react-native-svg";

/* The three looks: Flower, Light and Dark (owner, 14 Dec). */
export type Look = "flower" | "light" | "dark";

/* A five petal flower, a sun and a moon, drawn in one colour. Used by Choose your look and the corner glyph. */
export function LookIcon({ look, color, size = 18 }: { look: Look; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {look === "flower" ? (
        <>
          {[0, 72, 144, 216, 288].map((a) => (
            <Ellipse key={a} cx={12} cy={7.2} rx={3.1} ry={4.4} stroke={color} strokeWidth={1.5} fill="none" transform={`rotate(${a} 12 12)`} />
          ))}
          <Circle cx={12} cy={12} r={1.8} fill={color} />
        </>
      ) : look === "light" ? (
        <>
          <Circle cx={12} cy={12} r={4.5} stroke={color} strokeWidth={1.6} fill="none" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <Path key={a} d="M12 2.5v2.5" stroke={color} strokeWidth={1.6} strokeLinecap="round" transform={`rotate(${a} 12 12)`} />
          ))}
        </>
      ) : (
        <Path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" stroke={color} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
      )}
    </Svg>
  );
}
