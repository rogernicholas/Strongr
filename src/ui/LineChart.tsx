import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { useTheme } from '@/core/theme';

import { AppText } from './AppText';

interface Props {
  /** x is usually epoch ms; points must be sorted by x. */
  points: readonly { x: number; y: number }[];
  formatX(x: number): string;
  /** Axis labels at the right: top, middle and bottom grid lines. */
  formatY(y: number): string;
  height?: number;
  accessibilityLabel?: string;
}

const PAD = 10;
const AXIS = 44;

/**
 * One series: grid lines with their values at the right, open dots per session and a
 * filled dot on the latest one, first and last date underneath.
 */
export function LineChart({ points, formatX, formatY, height = 220, accessibilityLabel }: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  if (minY === maxY) {
    // Flat line: give it some room so it sits in the middle.
    minY -= 1;
    maxY += 1;
  }
  const plot = Math.max(0, width - AXIS);
  const sx = (x: number) =>
    maxX === minX ? plot / 2 : PAD + ((x - minX) / (maxX - minX)) * (plot - 2 * PAD);
  const sy = (y: number) => PAD + (1 - (y - minY) / (maxY - minY)) * (height - 2 * PAD);
  const coords = points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ');
  const grid = [maxY, (minY + maxY) / 2, minY];
  const last = points[points.length - 1];

  return (
    <View accessible accessibilityLabel={accessibilityLabel} style={{ gap: 8 }}>
      <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && points.length > 0 ? (
          <>
            <Svg width={width} height={height}>
              {grid.map((y) => (
                <Line
                  key={y}
                  x1={0}
                  x2={plot}
                  y1={sy(y)}
                  y2={sy(y)}
                  stroke={theme.colors.subtle}
                  strokeWidth={1}
                />
              ))}
              {points.length > 1 ? (
                <Polyline
                  points={coords}
                  fill="none"
                  stroke={theme.colors.accent}
                  strokeWidth={3}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ) : null}
              {points.map((p) =>
                p === last ? null : (
                  <Circle
                    key={p.x}
                    cx={sx(p.x)}
                    cy={sy(p.y)}
                    r={4}
                    fill={theme.colors.surface}
                    stroke={theme.colors.accent}
                    strokeWidth={2}
                  />
                ),
              )}
              {last ? (
                <Circle cx={sx(last.x)} cy={sy(last.y)} r={7} fill={theme.colors.accent} />
              ) : null}
            </Svg>
            {grid.map((y) => (
              <AppText
                key={y}
                variant="muted"
                numberOfLines={1}
                style={{
                  position: 'absolute',
                  right: 0,
                  width: AXIS - 6,
                  top: sy(y) - 10,
                  fontSize: 13,
                }}
              >
                {formatY(y)}
              </AppText>
            ))}
          </>
        ) : null}
      </View>
      {points.length > 0 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingRight: AXIS }}>
          <AppText variant="muted" style={{ fontSize: 13 }}>
            {formatX(minX)}
          </AppText>
          {maxX !== minX ? (
            <AppText variant="muted" style={{ fontSize: 13 }}>
              {formatX(maxX)}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
