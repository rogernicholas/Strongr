import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

interface Props {
  title: string;
  subtitle?: string | null;
  /** Shown at the right, on the title's line, e.g. the workout clock. */
  right?: ReactNode;
  /** Without it there is no back arrow (Android's back gesture still works). */
  onBack?(): void;
  backLabel?: string;
  /** Smaller title, for the busy workout screen. */
  compact?: boolean;
}

/** Optional back arrow, a title in the logo's typeface and a quiet line under it. */
export function ScreenHeader({ title, subtitle, right, onBack, backLabel, compact }: Props) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing(2),
        paddingHorizontal: onBack ? theme.spacing(2) : theme.spacing(5),
        paddingTop: theme.spacing(3),
        paddingBottom: theme.spacing(2),
      }}
    >
      {onBack ? (
        <IconButton
          icon="back"
          variant="bare"
          accessibilityLabel={backLabel ?? ''}
          onPress={onBack}
        />
      ) : null}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <AppText
            variant="display"
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ flex: 1, fontSize: compact ? 22 : 28, lineHeight: compact ? 30 : 36 }}
          >
            {title}
          </AppText>
          {right}
        </View>
        {subtitle ? <AppText variant="muted">{subtitle}</AppText> : null}
      </View>
    </View>
  );
}
