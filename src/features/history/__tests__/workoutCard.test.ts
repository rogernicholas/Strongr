import type { LoggedSet, Workout } from '@/data';

import { summarizeWorkoutCard } from '../workoutCard';

const MIN = 60_000;
const start = new Date(2026, 11, 15, 18).getTime();

const set = (
  weightKg: number | null,
  reps: number | null,
  at: number,
  isWarmup = false,
): LoggedSet => ({
  id: String(at),
  position: 0,
  weightKg,
  reps,
  durationS: reps === null ? 600 : null,
  distanceM: null,
  rpe: null,
  isWarmup,
  completedAt: start + at * MIN,
  restS: null,
});

const exercise = (name: string, sets: LoggedSet[]) => ({
  id: name,
  exerciseId: name,
  exerciseName: name,
  seedKey: null,
  muscleGroup: null,
  tracks: { weight: true, reps: true, time: false, distance: false },
  position: 0,
  sets,
});

const workout: Workout = {
  id: 'w',
  templateId: null,
  name: 'Legs',
  startedAt: start,
  endedAt: start + 30 * MIN,
  timezone: 'UTC',
  exercises: [
    exercise('Squat', [set(60, 10, 0, true), set(100, 12, 2), set(100, 11, 5), set(100, 10, 8)]),
    exercise('Leg press', []),
    exercise('Plank', [set(null, null, 24)]),
  ],
};

describe('summarizeWorkoutCard', () => {
  it('sums length, working sets and calories from the week’s bodyweight', () => {
    const s = summarizeWorkoutCard(workout, [{ weekStart: '2026-12-14', weightKg: 80 }]);
    expect(s.minutes).toBe(24);
    expect(s.workingSets).toBe(4);
    expect(s.kcal).toBe(160);
  });

  it('lists reps and the top working weight, and leaves out exercises without sets', () => {
    const s = summarizeWorkoutCard(workout, []);
    expect(s.kcal).toBeNull();
    expect(s.rows.map((r) => r.name)).toEqual(['Squat', 'Plank']);
    expect(s.rows[0]).toMatchObject({ reps: [10, 12, 11, 10], topKg: 100, other: [] });
    expect(s.rows[1]).toMatchObject({ reps: null, topKg: null });
    expect(s.rows[1]!.other).toHaveLength(1);
  });
});
