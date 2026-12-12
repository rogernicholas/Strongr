import { calendarDaysBetween } from '@/core/dates';

/** Days without a backup before Home shows the reminder. */
export const BACKUP_REMINDER_DAYS = 14;

/** Whole calendar days since the last backup, or null if there never was one. */
export function daysSinceBackup(lastBackupAt: number | null, now: Date): number | null {
  return lastBackupAt === null ? null : calendarDaysBetween(new Date(lastBackupAt), now);
}

/** Remind only someone who has workouts to lose. */
export function needsBackupReminder(
  lastBackupAt: number | null,
  finishedWorkouts: number,
  now: Date,
): boolean {
  if (finishedWorkouts === 0) return false;
  const days = daysSinceBackup(lastBackupAt, now);
  return days === null || days >= BACKUP_REMINDER_DAYS;
}
