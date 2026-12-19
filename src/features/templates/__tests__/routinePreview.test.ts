import type { LoggedSet } from '@/data';

import { estimateMinutes, lastSession } from '../routinePreview';

const set = (weightKg: number | null, reps: number | null, isWarmup = false): LoggedSet => ({
  id: String(Math.random()),
  position: 0,
  weightKg,
  reps,
  durationS: null,
  distanceM: null,
  rpe: null,
  isWarmup,
  completedAt: null,
  restS: null,
});

describe('lastSession', () => {
  it('counts working sets, first reps and the top weight', () => {
    const s = lastSession([set(40, 15, true), set(75, 12), set(77.5, 11), set(75, 10)]);
    expect(s).toMatchObject({ sets: 3, reps: 12, topKg: 77.5 });
  });

  it('is null with no working sets', () => {
    expect(lastSession([])).toBeNull();
    expect(lastSession([set(20, 10, true)])).toBeNull();
  });

  it('has no weight for bodyweight exercises', () => {
    expect(lastSession([set(null, 12)])).toMatchObject({ sets: 1, reps: 12, topKg: null });
  });
});

describe('estimateMinutes', () => {
  it('averages the latest three sessions', () => {
    expect(estimateMinutes([90, 20, 22, 24].map((m) => m * 60_000))).toBe(22);
  });

  it('is null without sessions', () => {
    expect(estimateMinutes([])).toBeNull();
  });
});
