import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { SUGGEST_REPS_RANGE, useSettings } from '@/core/settings';
import { useTheme } from '@/core/theme';
import type { WeightUnit } from '@/core/units';
import { AppText, NumberStepper, Screen, SegmentedControl, SettingsGroup, Toggle } from '@/ui';

/** `children` are extra sections from other features, composed by the app shell. */
export function SettingsScreen({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { settings, updateSettings } = useSettings();
  const [repsText, setRepsText] = useState(String(settings.suggestAtReps));

  // Saves only whole numbers in range; the field may hold anything while typing.
  function changeReps(text: string) {
    setRepsText(text);
    const value = Number(text);
    const { min, max } = SUGGEST_REPS_RANGE;
    if (Number.isInteger(value) && value >= min && value <= max && text.trim() !== '') {
      void updateSettings({ suggestAtReps: value });
    }
  }

  return (
    <Screen>
      {/* Each section is one card with roomy rows; sections sit well apart. */}
      <View style={{ gap: theme.spacing(7), paddingBottom: theme.spacing(4) }}>
        <SettingsGroup label={t('settings.units')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing(3) }}>
            <AppText style={{ flex: 1 }}>{t('settings.weightUnit')}</AppText>
            <View style={{ width: 128 }}>
              <SegmentedControl<WeightUnit>
                accessibilityLabel={t('settings.weightUnit')}
                value={settings.weightUnit}
                onChange={(weightUnit) => void updateSettings({ weightUnit })}
                idleColor={theme.colors.raised}
                options={[
                  { value: 'kg', label: 'kg' },
                  { value: 'lb', label: 'lb' },
                ]}
              />
            </View>
          </View>
        </SettingsGroup>

        <SettingsGroup label={t('settings.workout')}>
          <Toggle
            label={t('settings.restTimer')}
            hint={t('settings.restTimerHint')}
            value={settings.showRestTimer}
            onChange={(showRestTimer) => void updateSettings({ showRestTimer })}
          />
          <Toggle
            label={t('settings.workoutTimer')}
            hint={t('settings.workoutTimerHint')}
            value={settings.showWorkoutTimer}
            onChange={(showWorkoutTimer) => void updateSettings({ showWorkoutTimer })}
          />
        </SettingsGroup>

        <SettingsGroup label={t('settings.afterWorkout')}>
          <Toggle
            label={t('settings.suggestions')}
            hint={t('settings.suggestionsHint')}
            value={settings.weightSuggestions}
            onChange={(weightSuggestions) => void updateSettings({ weightSuggestions })}
          />
          <View style={{ gap: theme.spacing(3) }}>
            <AppText variant="muted">{t('settings.suggestAt')}</AppText>
            <NumberStepper
              label={t('logging.reps')}
              value={repsText}
              onChangeText={changeReps}
              step={1}
              disabled={!settings.weightSuggestions}
            />
          </View>
        </SettingsGroup>

        {children}
      </View>
    </Screen>
  );
}
