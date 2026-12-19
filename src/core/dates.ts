// Building an Intl.DateTimeFormat is slow on Android, so each one is made once and reused.
const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(language: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = language + JSON.stringify(options);
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(language, options);
    formatters.set(key, f);
  }
  return f;
}

/** "Thursday 15 October 2026" in the given language. */
export function formatLongDate(date: Date, language: string): string {
  return formatter(language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/** "Friday, December 18" (no year) in the given language. */
export function formatDayDate(date: Date, language: string): string {
  return formatter(language, { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
}

/** "14 Oct", or "14 Oct 2025" when not in the current year. */
export function formatShortDate(date: Date, language: string, now = new Date()): string {
  return formatter(language, {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(date);
}

/** "October 2026". */
export function formatMonth(date: Date, language: string): string {
  return formatter(language, { month: 'long', year: 'numeric' }).format(date);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as "YYYY-MM-DD". */
export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

/** Whole calendar days from `earlier` to `later` in local time (0 = same day). */
export function calendarDaysBetween(earlier: Date, later: Date): number {
  const day = (d: Date) => parseDateKey(localDateKey(d)).getTime();
  // Rounding absorbs the 23- and 25-hour days of daylight-saving switches.
  return Math.round((day(later) - day(earlier)) / (24 * 60 * 60 * 1000));
}

/** Weeks start on Monday. Returns the Monday of the date's week as "YYYY-MM-DD". */
export function weekStartKey(date: Date): string {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return localDateKey(monday);
}

/** Start (inclusive) and end (exclusive) of a local month, as epoch ms. */
export function monthRange(year: number, month: number): { from: number; to: number } {
  return { from: new Date(year, month, 1).getTime(), to: new Date(year, month + 1, 1).getTime() };
}

/** Weeks (Monday first) covering the month; days outside the month are null. */
export function monthGrid(year: number, month: number): (Date | null)[][] {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: (first.getDay() + 6) % 7 }, () => null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
