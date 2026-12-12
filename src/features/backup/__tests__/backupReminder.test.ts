import { daysSinceBackup, needsBackupReminder } from '../backupReminder';

const day = (d: number) => new Date(2026, 11, d, 12).getTime();
const now = new Date(2026, 11, 20, 9);

describe('backup reminder', () => {
  it('counts calendar days since the last backup', () => {
    expect(daysSinceBackup(null, now)).toBeNull();
    expect(daysSinceBackup(day(20), now)).toBe(0);
    expect(daysSinceBackup(day(6), now)).toBe(14);
  });

  it('reminds after 14 days, or when never backed up, but only with workouts', () => {
    expect(needsBackupReminder(null, 0, now)).toBe(false);
    expect(needsBackupReminder(null, 3, now)).toBe(true);
    expect(needsBackupReminder(day(7), 3, now)).toBe(false);
    expect(needsBackupReminder(day(6), 3, now)).toBe(true);
  });
});
