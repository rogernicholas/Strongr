import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { AppText, SegmentedControl } from '@/ui';

import type { Range } from './stats';

export const DASH = '–';

interface TileProps {
  label: string;
  /** Null shows `reason` (why there is no number yet) instead. */
  value: string | null;
  /** Quiet line under the value, e.g. "3 per week". */
  sub?: string | null;
  reason?: string;
  valueColor?: string;
  /** Smaller value text, for a word (an exercise name) rather than a number. */
  small?: boolean;
  /** Tiles per row. */
  columns?: 2 | 3;
}

const WIDTHS = { 2: '48.4%', 3: '31.8%' } as const;

/** A card with a small label, a big value and an optional quiet line under it. */
export function StatTile(props: TileProps) {
  const { label, value, sub, reason, valueColor, small, columns = 2 } = props;
  const theme = useTheme();
  return (
    <View
      style={{
        width: WIDTHS[columns],
        minHeight: 100,
        paddingVertical: 14,
        paddingHorizontal: columns === 3 ? 12 : 14,
        gap: 2,
        borderRadius: theme.radius.lg,
        backgroundColor: theme.colors.surface,
      }}
    >
      <AppText
        variant="label"
        numberOfLines={1}
        style={columns === 3 ? { fontSize: 11, letterSpacing: 0.9 } : undefined}
      >
        {label.toUpperCase()}
      </AppText>
      {value === null && reason ? (
        <AppText variant="muted" style={{ marginTop: 4 }}>
          {reason}
        </AppText>
      ) : (
        <>
          <AppText
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              fontSize: small ? 24 : columns === 3 ? 26 : 30,
              lineHeight: small ? 32 : columns === 3 ? 34 : 38,
              fontWeight: '700',
              color: valueColor ?? theme.colors.text,
            }}
          >
            {value ?? DASH}
          </AppText>
          {sub ? (
            <AppText variant="muted" numberOfLines={2}>
              {sub}
            </AppText>
          ) : null}
        </>
      )}
    </View>
  );
}

/** Rows of tiles with even gaps. */
export function TileGrid({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        rowGap: 10,
      }}
    >
      {children}
    </View>
  );
}

export function RangeControl({
  value,
  onChange,
  quiet,
}: {
  value: Range;
  onChange(range: Range): void;
  /** Small chips under a chart instead of the full-width bar. */
  quiet?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <SegmentedControl<Range>
      accessibilityLabel={t('stats.range')}
      value={value}
      onChange={onChange}
      variant={quiet ? 'quiet' : 'filled'}
      options={[
        { value: '1m', label: t('stats.range1m') },
        { value: '6m', label: t('stats.range6m') },
        { value: '1y', label: t('stats.range1y') },
        { value: 'all', label: t('stats.rangeAll') },
      ]}
    />
  );
}
