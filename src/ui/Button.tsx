import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

interface Props {
  label: string;
  onPress(): void;
  /**
   * primary: red main action. secondary: navy. accent: teal.
   * quiet: dark, for Cancel inside a navy dialog or card.
   */
  variant?: 'primary' | 'secondary' | 'accent' | 'quiet';
  disabled?: boolean;
  /** Small icon before the label, e.g. play on Start. */
  icon?: IconName;
  /** Taller button for the screen's main action. */
  large?: boolean;
}

export function Button({ label, onPress, variant = 'primary', disabled, icon, large }: Props) {
  const theme = useTheme();
  const { colors } = theme;
  const look = {
    primary: { bg: colors.primary, fg: colors.onPrimary, dim: colors.primaryDim },
    secondary: { bg: colors.surface, fg: colors.text, dim: colors.surface },
    accent: { bg: colors.accent, fg: colors.onAccent, dim: colors.accentDim },
    quiet: { bg: colors.background, fg: colors.textMuted, dim: colors.background },
  }[variant];
  const fg = disabled ? colors.textMuted : look.fg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: large ? 58 : theme.buttonHeight,
        borderRadius: large ? 20 : theme.radius.md,
        paddingHorizontal: theme.spacing(4),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: disabled
          ? look.dim
          : pressed && variant === 'secondary'
            ? colors.raised
            : look.bg,
        opacity: !disabled && pressed && variant !== 'secondary' ? 0.85 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {icon ? <Icon name={icon} size={20} color={fg} strokeWidth={2.4} /> : null}
        <AppText
          numberOfLines={1}
          style={{ color: fg, fontWeight: '600', fontSize: large ? 18 : 16 }}
        >
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}
