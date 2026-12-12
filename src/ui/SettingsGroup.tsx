import { Children, Fragment, type ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { AppText } from './AppText';

interface Props {
  label: string;
  children: ReactNode;
  /** Shown under the card, e.g. buttons that would blend into it. */
  footer?: ReactNode;
}

/**
 * A settings section: a small caps label, then one card with each child as a padded row,
 * separated by thin lines.
 */
export function SettingsGroup({ label, children, footer }: Props) {
  const theme = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={{ gap: theme.spacing(2) }}>
      <AppText variant="label" style={{ marginLeft: theme.spacing(1) }}>
        {label.toUpperCase()}
      </AppText>
      <View
        style={{
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.surface,
          overflow: 'hidden',
        }}
      >
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? (
              <View
                style={{
                  height: 1,
                  marginHorizontal: theme.spacing(4),
                  backgroundColor: theme.colors.subtle,
                }}
              />
            ) : null}
            <View
              style={{ paddingHorizontal: theme.spacing(4), paddingVertical: theme.spacing(4) }}
            >
              {row}
            </View>
          </Fragment>
        ))}
      </View>
      {footer ? <View style={{ marginTop: theme.spacing(1) }}>{footer}</View> : null}
    </View>
  );
}
