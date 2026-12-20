import type { SearchQuery } from './offer';

const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export interface LocalDateTime {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
}

export function splitLocal(value: string): LocalDateTime {
  const m = LOCAL.exec(value);
  if (!m) throw new Error(`Gecersiz tarih: ${value}`);
  return { year: m[1], month: m[2], day: m[3], hour: m[4], minute: m[5] };
}

export type QueryProblem = 'bad-format' | 'dropoff-before-pickup' | 'pickup-in-past' | 'too-long';

/** Turkey has no daylight saving time; local time is UTC+3 all year. */
export function localToUtcMillis(value: string): number {
  const p = splitLocal(value);
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour - 3, +p.minute);
}

export function validateQuery(q: SearchQuery, nowMillis: number): QueryProblem | null {
  if (!LOCAL.test(q.pickup) || !LOCAL.test(q.dropoff) || !q.locationId) return 'bad-format';
  const start = localToUtcMillis(q.pickup);
  const end = localToUtcMillis(q.dropoff);
  if (Number.isNaN(start) || Number.isNaN(end)) return 'bad-format';
  if (end <= start) return 'dropoff-before-pickup';
  if (start < nowMillis) return 'pickup-in-past';
  if (end - start > 90 * 24 * 3600 * 1000) return 'too-long';
  return null;
}
