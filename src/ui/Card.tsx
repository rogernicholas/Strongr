import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/core/theme';

interface Props {
  children: ReactNode;
  onPress?(): void;
  onLongPress?(): void;
  accessibilityLabel?: string;
  /** A thin coloured outline, e.g. teal for the card in focus. */
  outline?: string;
  style?: StyleProp<ViewStyle>;
}

export function Card(props: Props) {
  const { children, onPress, onLongPress, accessibilityLabel, outline, style } = props;
  const theme = useTheme();
  const base: ViewStyle = {
    padding: theme.spacing(4),
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: outline ?? theme.colors.border,
    backgroundColor: theme.colors.surface,
    gap: 4,
  };
  if (!onPress && !onLongPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [base, style, pressed && { backgroundColor: theme.colors.raised }]}
    >
      {children}
    </Pressable>
  );
}
