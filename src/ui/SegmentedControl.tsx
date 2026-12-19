import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';

import { AppText } from './AppText';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  options: readonly Option<T>[];
  value: T;
  onChange(value: T): void;
  accessibilityLabel: string;
  /** Background of the track; defaults to the card colour. */
  idleColor?: string;
  /**
   * filled: a navy track with a teal pill for the choice.
   * quiet: no track, small text, a navy pill for the choice (e.g. under a chart).
   */
  variant?: 'filled' | 'quiet';
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  idleColor,
  variant = 'filled',
}: Props<T>) {
  const theme = useTheme();
  const quiet = variant === 'quiet';
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: 'row',
        alignSelf: quiet ? 'center' : 'stretch',
        gap: quiet ? 4 : 0,
        padding: quiet ? 0 : 4,
        borderRadius: theme.radius.md,
        backgroundColor: quiet ? 'transparent' : (idleColor ?? theme.colors.surface),
      }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={{
              flex: quiet ? 0 : 1,
              minHeight: quiet ? 40 : theme.buttonHeight - 8,
              minWidth: quiet ? 52 : undefined,
              paddingHorizontal: quiet ? 14 : 4,
              borderRadius: theme.radius.md - 4,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: selected
                ? quiet
                  ? theme.colors.surface
                  : theme.colors.accent
                : 'transparent',
            }}
          >
            <AppText
              style={{
                color: selected
                  ? quiet
                    ? theme.colors.text
                    : theme.colors.onAccent
                  : theme.colors.textMuted,
                fontWeight: '600',
              }}
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
