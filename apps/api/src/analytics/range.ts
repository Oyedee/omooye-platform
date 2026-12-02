const DAY_MS = 86_400_000;
export const DEFAULT_RANGE_DAYS = 30;
export const MAX_RANGE_DAYS = 366;

export interface DateRange {
  /** Inclusive start, 00:00 UTC. */
  start: Date;
  /** Exclusive end: 00:00 UTC the day after `to`. */
  end: Date;
  from: string;
  to: string;
  days: number;
  /** Trend charts group by day up to 92 days, by week beyond. */
  bucket: 'day' | 'week';
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/**
 * API spec §10: every report takes `from` and `to` as YYYY-MM-DD (UTC, both inclusive).
 * Missing values mean the last 30 days up to today. Returns an error message for bad ranges.
 */
export function resolveRange(
  from: string | undefined,
  to: string | undefined,
  now = new Date(),
): DateRange | string {
  const toDate = to ? new Date(`${to}T00:00:00Z`) : new Date(`${ymd(now)}T00:00:00Z`);
  const fromDate = from
    ? new Date(`${from}T00:00:00Z`)
    : new Date(toDate.getTime() - (DEFAULT_RANGE_DAYS - 1) * DAY_MS);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime()))
    return 'Dates must be YYYY-MM-DD';
  if (fromDate > toDate) return '`from` must be on or before `to`';
  const days = Math.round((toDate.getTime() - fromDate.getTime()) / DAY_MS) + 1;
  if (days > MAX_RANGE_DAYS) return `Choose a range of at most ${MAX_RANGE_DAYS} days`;
  return {
    start: fromDate,
    end: new Date(toDate.getTime() + DAY_MS),
    from: ymd(fromDate),
    to: ymd(toDate),
    days,
    bucket: days > 92 ? 'week' : 'day',
  };
}

/** Median of a list, or null when empty. */
export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}
