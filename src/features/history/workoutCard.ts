import { weekStartKey } from '@/core/dates';
import { bodyweightFor, workingSets, workoutCalories, workoutLengthMs } from '@/core/training';
import type { LoggedSet, Workout } from '@/data';

export interface CardRow {
  id: string;
  name: string;
  /** Reps of each set ("12 · 11 · 10"), when every set has reps. */
  reps: number[] | null;
  /** Heaviest working weight (kg); null without weight. */
  topKg: number | null;
  /** Sets without reps (cardio, holds), to be written out in full. */
  other: LoggedSet[];
}

export interface CardSummary {
  minutes: number | null;
  workingSets: number;
  kcal: number | null;
  rows: CardRow[];
}

/** What a calendar workout card shows: length, sets, calories and one line per exercise. */
export function summarizeWorkoutCard(
  workout: Workout,
  bodyweights: readonly { weekStart: string; weightKg: number }[],
): CardSummary {
  const done = workout.exercises.filter((e) => e.sets.length > 0);
  const sets = done.flatMap((e) => e.sets);
  const length = workoutLengthMs(workout, sets);
  const kg = bodyweightFor(bodyweights, weekStartKey(new Date(workout.startedAt)));
  return {
    minutes: length === null ? null : Math.max(1, Math.round(length / 60_000)),
    workingSets: workingSets(sets).length,
    kcal: kg === null ? null : Math.round(workoutCalories(kg, workout)),
    rows: done.map((e) => {
      const weights = workingSets(e.sets).flatMap((s) => (s.weightKg === null ? [] : [s.weightKg]));
      const allReps = e.sets.every((s) => s.reps !== null);
      return {
        id: e.id,
        name: e.exerciseName,
        reps: allReps ? e.sets.map((s) => s.reps!) : null,
        topKg: weights.length ? Math.max(...weights) : null,
        other: allReps ? [] : e.sets,
      };
    }),
  };
}
