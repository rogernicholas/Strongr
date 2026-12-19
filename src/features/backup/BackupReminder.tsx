import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';

import { useDb } from '@/core/db';
import { useTranslation } from '@/core/i18n';
import { useSettings } from '@/core/settings';
import { useTheme } from '@/core/theme';
import { createWorkoutRepository } from '@/data';
import { AppText, Icon } from '@/ui';

import { daysSinceBackup, needsBackupReminder } from './backupDue';
import { useFullBackup } from './useFullBackup';

/** A quiet "Not backed up yet · Back up" line on Home once the last backup is two weeks old. */
export function BackupReminder({ reloadToken }: { reloadToken: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const db = useDb();
  const { settings } = useSettings();
  const { backUp, busy } = useFullBackup();
  const [workouts, setWorkouts] = useState(0);

  useEffect(() => {
    let active = true;
    void createWorkoutRepository(db)
      .countFinished()
      .then((n) => active && setWorkouts(n));
    return () => {
      active = false;
    };
  }, [db, reloadToken]);

  const now = new Date();
  if (!needsBackupReminder(settings.lastBackupAt, workouts, now)) return null;
  const days = daysSinceBackup(settings.lastBackupAt, now);
  const status =
    days === null
      ? t('fullBackup.remindNeverText')
      : t('fullBackup.remindDaysText', { count: days });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${status}. ${t('fullBackup.remindAction')}`}
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={() => void backUp()}
      style={({ pressed }) => ({
        minHeight: 40,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        opacity: busy ? 0.5 : pressed ? 0.6 : 1,
      })}
    >
      <Icon name="cloudOff" size={20} color={theme.colors.textMuted} strokeWidth={1.6} />
      <AppText variant="muted" style={{ fontSize: 15 }}>
        {status}
      </AppText>
      <AppText style={{ color: theme.colors.accent, fontWeight: '700', fontSize: 15 }}>
        {t('fullBackup.remindAction')}
      </AppText>
    </Pressable>
  );
}
