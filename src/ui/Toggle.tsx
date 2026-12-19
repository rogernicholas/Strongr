import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';

import { AppText } from './AppText';

interface Props {
  label: string;
  /** Optional second line under the label. */
  hint?: string;
  value: boolean;
  onChange(value: boolean): void;
  /** Quieter label, for a secondary switch inside a card. */
  muted?: boolean;
}

/** A tappable row with an on/off switch: settings and the warm-up flag. */
export function Toggle({ label, hint, value, onChange, muted }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <AppText variant={muted ? 'muted' : 'body'} style={muted ? { fontSize: 16 } : undefined}>
          {label}
        </AppText>
        {hint ? <AppText variant="muted">{hint}</AppText> : null}
      </View>
      <View
        style={{
          width: 48,
          height: 28,
          padding: 3,
          borderRadius: 14,
          alignItems: value ? 'flex-end' : 'flex-start',
          backgroundColor: value ? theme.colors.accent : theme.colors.well,
        }}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: value ? theme.colors.text : theme.colors.textMuted,
          }}
        />
      </View>
    </Pressable>
  );
}
