import { View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { useSettings } from '@/core/settings';
import { AppText, Button } from '@/ui';

import { daysSinceBackup } from './backupReminder';
import { useFullBackup } from './useFullBackup';

/** Settings section: last backup, Back up now, Restore. */
export function BackupSection() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const { backUp, restore, busy } = useFullBackup();
  const days = daysSinceBackup(settings.lastBackupAt, new Date());
  const last =
    days === null
      ? t('fullBackup.never')
      : days === 0
        ? t('fullBackup.lastToday')
        : t('fullBackup.lastDays', { count: days });

  return (
    <View style={{ gap: 8 }}>
      <AppText variant="label">{t('fullBackup.section').toUpperCase()}</AppText>
      <AppText>{last}</AppText>
      <AppText variant="muted">{t('fullBackup.hint')}</AppText>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button
            label={t('fullBackup.backUp')}
            variant="accent"
            disabled={busy}
            onPress={() => void backUp()}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label={t('fullBackup.restore')}
            variant="secondary"
            disabled={busy}
            onPress={() => void restore()}
          />
        </View>
      </View>
    </View>
  );
}
