import Svg, { Rect } from 'react-native-svg';

/** Workout-day dot: a small square with the logo dot's corner rounding (about 30%). */
export const DOT = 8;
const DOT_RADIUS = 2.4;

/**
 * Drawn with SVG so the rounded corners show on every phone; a View's small border
 * radius came out square on Android. No colour leaves the space empty.
 */
export function DayDot({ color, marginTop = 2 }: { color: string | null; marginTop?: number }) {
  return (
    <Svg width={DOT} height={DOT} style={{ marginTop }}>
      {color ? <Rect width={DOT} height={DOT} rx={DOT_RADIUS} fill={color} /> : null}
    </Svg>
  );
}
