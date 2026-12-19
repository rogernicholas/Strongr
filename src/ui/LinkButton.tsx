import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';

import { AppText } from './AppText';

interface Props {
  label: string;
  onPress(): void;
  disabled?: boolean;
  /** accent: teal and bold, no underline (e.g. Export .txt beside a heading). */
  variant?: 'muted' | 'accent';
}

/** Small, quiet text button for secondary actions (Settings, About, Export). */
export function LinkButton({ label, onPress, disabled, variant = 'muted' }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        minHeight: theme.minTouch,
        paddingHorizontal: variant === 'accent' ? 0 : 12,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.5 : pressed ? 0.6 : 1,
      })}
    >
      <AppText
        variant="muted"
        style={
          variant === 'accent'
            ? { color: theme.colors.accent, fontWeight: '700', fontSize: 15 }
            : { textDecorationLine: 'underline' }
        }
      >
        {label}
      </AppText>
    </Pressable>
  );
}
