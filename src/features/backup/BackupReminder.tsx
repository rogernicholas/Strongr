import { useEffect, useState } from 'react';

import { useDb } from '@/core/db';
import { useTranslation } from '@/core/i18n';
import { useSettings } from '@/core/settings';
import { createWorkoutRepository } from '@/data';
import { LinkButton } from '@/ui';

import { daysSinceBackup, needsBackupReminder } from './backupReminder';
import { useFullBackup } from './useFullBackup';

/** A quiet "Back up" link on Home once the last backup is two weeks old. */
export function BackupReminder({ reloadToken }: { reloadToken: number }) {
  const { t } = useTranslation();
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
  return (
    <LinkButton
      label={
        days === null ? t('fullBackup.remindNever') : t('fullBackup.remindDays', { count: days })
      }
      disabled={busy}
      onPress={() => void backUp()}
    />
  );
}
