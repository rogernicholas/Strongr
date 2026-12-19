import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

interface Props {
  title: string;
  subtitle?: string | null;
  /** Shown at the right, e.g. the workout clock. */
  right?: ReactNode;
  onBack(): void;
  backLabel: string;
}

/** Back arrow, a big title in the logo's typeface and a quiet line under it. */
export function ScreenHeader({ title, subtitle, right, onBack, backLabel }: Props) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing(2),
        paddingHorizontal: theme.spacing(2),
        paddingTop: theme.spacing(3),
        paddingBottom: theme.spacing(2),
      }}
    >
      <IconButton icon="back" variant="bare" accessibilityLabel={backLabel} onPress={onBack} />
      <View style={{ flex: 1 }}>
        <AppText
          variant="display"
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ fontSize: 28, lineHeight: 36 }}
        >
          {title}
        </AppText>
        {subtitle ? <AppText variant="muted">{subtitle}</AppText> : null}
      </View>
      {right ? <View style={{ paddingRight: theme.spacing(2) }}>{right}</View> : null}
    </View>
  );
}
