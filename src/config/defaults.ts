import type { WeightUnit } from '@/core/units';

/** Every user-facing option, in one object. */
export interface Settings {
  weightUnit: WeightUnit;
  rpeEnabled: boolean;
  /**
   * Count-up rest clock on the workout screen. Replaces the never-shown `restTimerEnabled`
   * (stored as false on early installs), so the new default reaches everyone.
   */
  showRestTimer: boolean;
  /** Time since the workout started, beside the rest timer. */
  showWorkoutTimer: boolean;
  /** "Try more weight" lines on the good-job screen. */
  weightSuggestions: boolean;
  /** Reps every working set must reach before more weight is suggested. */
  suggestAtReps: number;
  plateCalculatorEnabled: boolean;
  socialEnabled: boolean;
  /** When the last full backup was shared (epoch ms), for the reminder. Not an option. */
  lastBackupAt: number | null;
}

export const defaultSettings: Settings = {
  weightUnit: 'kg',
  rpeEnabled: false,
  showRestTimer: true,
  showWorkoutTimer: true,
  weightSuggestions: true,
  suggestAtReps: 14,
  plateCalculatorEnabled: false,
  socialEnabled: false,
  lastBackupAt: null,
};

export const DEFAULT_LANGUAGE = 'en';
