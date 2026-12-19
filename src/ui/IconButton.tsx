import { Pressable } from 'react-native';

import { useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';

interface Props {
  icon: IconName;
  accessibilityLabel: string;
  onPress(): void;
  /** filled: a round navy button. bare: just the icon, for headers. */
  variant?: 'filled' | 'bare';
  size?: number;
  disabled?: boolean;
}

/** A round icon-only button, e.g. the month arrows and the back arrow. */
export function IconButton(props: Props) {
  const { icon, accessibilityLabel, onPress, variant = 'filled', size = 48, disabled } = props;
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor:
          variant === 'filled'
            ? pressed
              ? theme.colors.raised
              : theme.colors.surface
            : pressed
              ? theme.colors.surface
              : 'transparent',
        opacity: disabled ? 0.4 : 1,
      })}
    >
      <Icon name={icon} size={variant === 'filled' ? 20 : 24} />
    </Pressable>
  );
}
