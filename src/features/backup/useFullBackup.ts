import { useState } from 'react';

import { formatLongDate, localDateKey } from '@/core/dates';
import { LATEST_SCHEMA_VERSION, useDb } from '@/core/db';
import { useTranslation } from '@/core/i18n';
import { track } from '@/core/services';
import { useSettings } from '@/core/settings';
import {
  BackupTooNewError,
  createBackupRepository,
  createSettingsRepository,
  parseBackup,
  type BackupFile,
  type RestoreSummary,
} from '@/data';
import { useDialog } from '@/ui';

import { pickTextFile, saveSafetyCopy, shareJsonFile } from './fullBackupFile';

const activeCount = (backup: BackupFile, table: 'workouts' | 'templates') =>
  backup.tables[table].filter((r) => r.deleted_at === null).length;

/** Back up everything to a file, and restore (merge) from one. */
export function useFullBackup() {
  const { t, i18n } = useTranslation();
  const db = useDb();
  const dialog = useDialog();
  const { updateSettings } = useSettings();
  const [busy, setBusy] = useState(false);

  async function backUp() {
    if (busy) return;
    setBusy(true);
    try {
      const backup = await createBackupRepository(db).exportAll();
      await shareJsonFile(
        `strongr-backup-${localDateKey(new Date())}.json`,
        JSON.stringify(backup),
        t('fullBackup.backUp'),
      );
      // The share sheet can't tell us where the file went, so closing it counts as backed up.
      await updateSettings({ lastBackupAt: Date.now() });
      track('backup_shared', { workouts: activeCount(backup, 'workouts') });
    } catch {
      void dialog({ title: t('fullBackup.backUpFailed'), confirmLabel: t('common.ok') });
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    if (busy) return;
    setBusy(true);
    try {
      const text = await pickTextFile();
      if (text === null) return;

      let backup: BackupFile;
      let raw: unknown;
      try {
        raw = JSON.parse(text);
        backup = parseBackup(raw, LATEST_SCHEMA_VERSION);
      } catch (error) {
        void dialog({
          title: t('fullBackup.unreadableTitle'),
          message: t(
            error instanceof BackupTooNewError
              ? 'fullBackup.tooNewBody'
              : 'fullBackup.unreadableBody',
          ),
          confirmLabel: t('common.ok'),
        });
        return;
      }

      const ok = await dialog({
        title: t('fullBackup.confirmTitle'),
        message: t('fullBackup.confirmBody', {
          date: formatLongDate(new Date(backup.exportedAt), i18n.language),
          workouts: activeCount(backup, 'workouts'),
          routines: activeCount(backup, 'templates'),
        }),
        confirmLabel: t('fullBackup.restore'),
        cancelLabel: t('common.cancel'),
      });
      if (!ok) return;

      const repo = createBackupRepository(db);
      saveSafetyCopy(JSON.stringify(await repo.exportAll()));
      const summary: RestoreSummary = await repo.restore(raw);
      // Settings may have come from the backup: put them on screen.
      await updateSettings(await createSettingsRepository(db).load());
      track('backup_restored', { workouts: summary.workouts.added });
      void dialog({
        title: t('fullBackup.doneTitle'),
        message: t('fullBackup.doneBody', {
          added: summary.workouts.added,
          updated: summary.workouts.updated,
        }),
        confirmLabel: t('common.ok'),
      });
    } catch {
      void dialog({
        title: t('fullBackup.restoreFailedTitle'),
        message: t('fullBackup.restoreFailedBody'),
        confirmLabel: t('common.ok'),
      });
    } finally {
      setBusy(false);
    }
  }

  return { backUp, restore, busy };
}
