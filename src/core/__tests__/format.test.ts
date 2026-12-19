import {
  formatClock,
  formatDuration,
  formatSetCompact,
  formatSetShort,
  formatVolume,
  formatWeight,
} from '@/core/format';

const set = (weightKg: number | null, reps: number | null, durationS: number | null = null) => ({
  weightKg,
  reps,
  durationS,
  distanceM: null,
});
const reps = (n: number) => `${n} ${n === 1 ? 'rep' : 'reps'}`;

describe('formatSetShort', () => {
  it('labels weight and reps so they cannot be mixed up', () => {
    expect(formatSetShort(set(20, 15), 'kg', reps)).toBe('20 kg × 15 reps');
    expect(formatSetShort(set(7.5, 1), 'kg', reps)).toBe('7.5 kg × 1 rep');
    expect(formatSetShort(set(100, 5), 'lb', reps)).toBe('220.46 lb × 5 reps');
    expect(formatSetShort(set(40, null), 'kg', reps)).toBe('40 kg');
  });

  it('formats bodyweight reps and timed sets', () => {
    expect(formatSetShort(set(null, 12), 'kg', reps)).toBe('12 reps');
    expect(formatSetShort(set(null, null, 90), 'kg', reps)).toBe('1:30');
    expect(formatDuration(45)).toBe('45 s');
    expect(formatClock(45.9)).toBe('0:45');
    expect(formatClock(725)).toBe('12:05');
    expect(formatClock(3599)).toBe('59:59');
    expect(formatClock(3725)).toBe('1:02:05');
  });
});

describe('formatWeight, formatVolume and formatSetCompact', () => {
  const lift = { weightKg: 75, reps: 12, durationS: null, distanceM: null };

  it('formats weights and volume in the chosen unit', () => {
    expect(formatWeight(22.5, 'kg')).toBe('22.5 kg');
    expect(formatVolume(850, 'kg')).toBe('850 kg');
    expect(formatVolume(2640, 'kg')).toBe('2.6 t');
    expect(formatVolume(1000, 'lb')).toBe('2205 lb');
    expect(formatVolume(10000, 'lb')).toBe('22k lb');
  });

  it('writes weight × reps without units, and falls back for other sets', () => {
    expect(formatSetCompact(lift, 'kg', reps)).toBe('75 × 12');
    expect(formatSetCompact({ ...lift, weightKg: null }, 'kg', reps)).toBe('12 reps');
    expect(
      formatSetCompact({ ...lift, weightKg: null, reps: null, durationS: 90 }, 'kg', reps),
    ).toBe('1:30');
  });
});
