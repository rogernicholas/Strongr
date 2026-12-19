import { Pressable, TextInput, View } from 'react-native';

import { fonts, useTheme } from '@/core/theme';

import { AppText } from './AppText';

interface Props {
  label: string;
  value: string;
  onChangeText(text: string): void;
  step: number;
  decimals?: boolean;
  disabled?: boolean;
  /**
   * row: label, then −, a wide field and + in one line (Settings).
   * box: a dark box with the label on top and − big number + under it (workout screen).
   */
  variant?: 'row' | 'box';
}

function bump(text: string, delta: number): string {
  const current = Number(text.replace(',', '.'));
  const next = Math.max(0, (Number.isFinite(current) ? current : 0) + delta);
  return String(Math.round(next * 100) / 100);
}

/** A number field with − and + buttons that step it up and down. */
export function NumberStepper(props: Props) {
  const { label, value, onChangeText, step, decimals = false, disabled = false } = props;
  const box = props.variant === 'box';
  const theme = useTheme();
  const button = (sign: -1 | 1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${sign < 0 ? '−' : '+'}${step} ${label}`}
      onPress={() => onChangeText(bump(value, sign * step))}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => ({
        width: box ? 36 : 44,
        height: box ? 36 : 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: box ? theme.colors.surface : theme.colors.background,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <AppText style={{ fontSize: 22, lineHeight: 26, color: theme.colors.accent }}>
        {sign < 0 ? '−' : '+'}
      </AppText>
    </Pressable>
  );
  const field = (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
      selectTextOnFocus
      editable={!disabled}
      accessibilityLabel={label}
      style={{
        flex: 1,
        minWidth: 0,
        height: box ? 48 : 52,
        paddingVertical: 0,
        paddingHorizontal: box ? 0 : 4,
        textAlign: 'center',
        // Long numbers (52.5, 102.5) shrink so they fit between the buttons.
        fontSize: box ? (value.length <= 3 ? 30 : value.length === 4 ? 26 : 22) : 26,
        fontFamily: fonts.bold,
        borderBottomWidth: box ? 0 : 2,
        color: theme.colors.text,
        borderColor: theme.colors.subtle,
      }}
    />
  );

  if (box) {
    return (
      <View
        style={{
          flex: 1,
          paddingTop: 10,
          paddingBottom: 8,
          paddingHorizontal: 6,
          gap: 2,
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.well,
          opacity: disabled ? 0.4 : 1,
        }}
      >
        <AppText variant="label" style={{ textAlign: 'center' }}>
          {label.toUpperCase()}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          {button(-1)}
          {field}
          {button(1)}
        </View>
      </View>
    );
  }

  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: disabled ? 0.4 : 1 }}
    >
      <AppText variant="label" style={{ width: 52 }}>
        {label.toUpperCase()}
      </AppText>
      {button(-1)}
      {field}
      {button(1)}
    </View>
  );
}
