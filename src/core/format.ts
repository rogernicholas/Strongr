import { formatNumber, toDisplayWeight, type WeightUnit } from './units';

export interface SetValues {
  weightKg: number | null;
  reps: number | null;
  durationS: number | null;
  distanceM: number | null;
}

/** "1:30" for 90 seconds, "45 s" under a minute. */
export function formatDuration(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** Stopwatch style, "0:45", "12:05", "1:02:05" from an hour. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const ss = String(s % 60).padStart(2, '0');
  if (s < 3600) return `${Math.floor(s / 60)}:${ss}`;
  const mm = String(Math.floor(s / 60) % 60).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${mm}:${ss}`;
}

export function formatDistance(meters: number): string {
  return meters >= 1000 ? `${formatNumber(meters / 1000, 2)} km` : `${formatNumber(meters, 0)} m`;
}

/**
 * Text for one set that says what each number is, e.g. "50 kg × 7 reps", "12 reps"
 * (bodyweight), "1:30", "2 km · 8:00". `reps` words a rep count, e.g. via i18n plurals.
 */
export function formatSetShort(
  set: SetValues,
  unit: WeightUnit,
  reps: (count: number) => string,
): string {
  const parts: string[] = [];
  const weight =
    set.weightKg === null
      ? null
      : `${formatNumber(toDisplayWeight(set.weightKg, unit), 2)} ${unit}`;
  if (weight !== null && set.reps !== null) parts.push(`${weight} × ${reps(set.reps)}`);
  else if (set.reps !== null) parts.push(reps(set.reps));
  else if (weight !== null) parts.push(weight);
  if (set.distanceM !== null) parts.push(formatDistance(set.distanceM));
  if (set.durationS !== null) parts.push(formatDuration(set.durationS));
  return parts.join(' · ');
}

/** "75 kg", "22.5 kg", "165 lb". */
export function formatWeight(kg: number, unit: WeightUnit): string {
  return `${formatNumber(toDisplayWeight(kg, unit), 2)} ${unit}`;
}

/** Total lifted: "850 kg", "2.6 t" from a tonne; "1870 lb", "12.4k lb" from 10000 lb. */
export function formatVolume(kg: number, unit: WeightUnit): string {
  if (unit === 'kg')
    return kg >= 1000 ? `${formatNumber(kg / 1000, 1)} t` : `${formatNumber(kg, 0)} kg`;
  const lb = toDisplayWeight(kg, unit);
  return lb >= 10_000 ? `${formatNumber(lb / 1000, 1)}k lb` : `${formatNumber(lb, 0)} lb`;
}

/**
 * Compact text for a set in a table whose columns already say kg and reps: "75 × 12".
 * Sets without both weight and reps fall back to formatSetShort.
 */
export function formatSetCompact(
  set: SetValues,
  unit: WeightUnit,
  reps: (count: number) => string,
): string {
  if (
    set.weightKg !== null &&
    set.reps !== null &&
    set.durationS === null &&
    set.distanceM === null
  )
    return `${formatNumber(toDisplayWeight(set.weightKg, unit), 2)} × ${set.reps}`;
  return formatSetShort(set, unit, reps);
}
