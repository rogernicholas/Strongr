import Svg, { Circle, Path, Polyline } from 'react-native-svg';

import { useTheme } from '@/core/theme';

export type IconName =
  | 'back'
  | 'chevronLeft'
  | 'chevronRight'
  | 'play'
  | 'plus'
  | 'list'
  | 'check'
  | 'checkCircle'
  | 'circle'
  | 'more'
  | 'grip'
  | 'cloudOff'
  | 'trophy'
  | 'trendUp'
  | 'trendFlat'
  | 'trendDown'
  | 'arrowUp';

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

/** Small line icons drawn with SVG, so no icon font or new dependency is needed. */
export function Icon({ name, size = 22, color, strokeWidth = 2 }: Props) {
  const theme = useTheme();
  const c = color ?? theme.colors.text;
  const line = {
    stroke: c,
    strokeWidth,
    fill: 'none',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      {name === 'back' ? <Path d="M20 12H4M10 6l-6 6 6 6" {...line} /> : null}
      {name === 'chevronLeft' ? <Polyline points="15 5 8 12 15 19" {...line} /> : null}
      {name === 'chevronRight' ? <Polyline points="9 5 16 12 9 19" {...line} /> : null}
      {name === 'play' ? <Path d="M7 4.5v15l12-7.5z" {...line} /> : null}
      {name === 'plus' ? <Path d="M12 4v16M4 12h16" {...line} /> : null}
      {name === 'list' ? (
        <>
          <Path d="M9 6h11M9 12h11M9 18h11" {...line} />
          <Circle cx={4.5} cy={6} r={1.2} fill={c} />
          <Circle cx={4.5} cy={12} r={1.2} fill={c} />
          <Circle cx={4.5} cy={18} r={1.2} fill={c} />
        </>
      ) : null}
      {name === 'check' ? <Polyline points="4 12.5 9.5 18 20 6.5" {...line} /> : null}
      {name === 'checkCircle' ? (
        <>
          <Circle cx={12} cy={12} r={9.5} {...line} />
          <Polyline points="7.5 12.5 10.8 15.6 16.5 9" {...line} />
        </>
      ) : null}
      {name === 'circle' ? <Circle cx={12} cy={12} r={9.5} {...line} /> : null}
      {name === 'more' ? (
        <>
          <Circle cx={5} cy={12} r={1.6} fill={c} />
          <Circle cx={12} cy={12} r={1.6} fill={c} />
          <Circle cx={19} cy={12} r={1.6} fill={c} />
        </>
      ) : null}
      {name === 'grip'
        ? [7, 12, 17].flatMap((y) =>
            [9, 15].map((x) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.5} fill={c} />),
          )
        : null}
      {name === 'cloudOff' ? (
        <>
          <Path
            d="M7 18h10.5a3.5 3.5 0 0 0 1.2-6.8A6 6 0 0 0 8.3 8.6 4.8 4.8 0 0 0 7 18z"
            {...line}
          />
          <Path d="M3 3l18 18" {...line} />
        </>
      ) : null}
      {name === 'trophy' ? (
        <>
          <Path d="M8 4h8v5a4 4 0 0 1-8 0z" {...line} />
          <Path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7" {...line} />
        </>
      ) : null}
      {name === 'trendUp' ? (
        <>
          <Polyline points="3 17 9 11 13 14 21 6" {...line} />
          <Polyline points="15 6 21 6 21 12" {...line} />
        </>
      ) : null}
      {name === 'trendDown' ? (
        <>
          <Polyline points="3 7 9 13 13 10 21 18" {...line} />
          <Polyline points="15 18 21 18 21 12" {...line} />
        </>
      ) : null}
      {name === 'trendFlat' ? <Path d="M3 12h17M15 7l5 5-5 5" {...line} /> : null}
      {name === 'arrowUp' ? <Path d="M12 20V4M5 11l7-7 7 7" {...line} /> : null}
    </Svg>
  );
}
