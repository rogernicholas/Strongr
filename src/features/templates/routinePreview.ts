import { workingSets } from '@/core/training';
import type { LoggedSet } from '@/data';

/** What an exercise looked like last session, for the Next up card. */
export interface LastSession {
  /** Working sets logged. */
  sets: number;
  /** Reps of the first working set ("3 × 12"); null without reps. */
  reps: number | null;
  /** Heaviest working weight (kg); null without weight. */
  topKg: number | null;
  /** First working set, for exercises without weight and reps (cardio, holds). */
  first: LoggedSet;
}

/** Null when the exercise has never been logged (or only warm-ups). */
export function lastSession(sets: readonly LoggedSet[]): LastSession | null {
  const working = workingSets(sets);
  const first = working[0];
  if (!first) return null;
  const weights = working.flatMap((s) => (s.weightKg === null ? [] : [s.weightKg]));
  return {
    sets: working.length,
    reps: first.reps,
    topKg: weights.length ? Math.max(...weights) : null,
    first,
  };
}

/** How many past sessions of a routine its time estimate averages. */
const ESTIMATE_SESSIONS = 3;

/** Average length of the routine's latest sessions, in whole minutes; null without any. */
export function estimateMinutes(lengthsMs: readonly number[]): number | null {
  const recent = lengthsMs.slice(-ESTIMATE_SESSIONS);
  if (recent.length === 0) return null;
  const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
  return Math.max(1, Math.round(avg / 60_000));
}
