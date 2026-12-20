import type { Language } from '../i18n/i18n';

/** Dates are plain `YYYY-MM-DD` strings in Turkish local time; no Date objects leak out. */

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number);
  return [y, m, d];
}

function fromUtc(t: Date): string {
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = parts(iso);
  return fromUtc(new Date(Date.UTC(y, m - 1, d + days)));
}

/** First day of the month `months` away from the month of `iso`. */
export function addMonths(iso: string, months: number): string {
  const [y, m] = parts(iso);
  return fromUtc(new Date(Date.UTC(y, m - 1 + months, 1)));
}

export function monthStart(iso: string): string {
  const [y, m] = parts(iso);
  return `${y}-${pad(m)}-01`;
}

/** Turkish calendars start on Monday, American English ones on Sunday. */
export function weekStart(language: Language): 0 | 1 {
  return language === 'tr' ? 1 : 0;
}

/** Six full weeks around the month of `iso`, as the calendar shows them. */
export function monthGrid(iso: string, firstWeekday: 0 | 1): { date: string; inMonth: boolean }[] {
  const first = monthStart(iso);
  const [y, m] = parts(first);
  const weekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const lead = (weekday - firstWeekday + 7) % 7;
  const start = addDays(first, -lead);
  return Array.from({ length: 42 }, (_, i) => {
    const date = addDays(start, i);
    return { date, inMonth: date.slice(0, 7) === first.slice(0, 7) };
  });
}

const LOCALES: Record<Language, string> = { tr: 'tr-TR', en: 'en-US' };

function utcDate(iso: string): Date {
  const [y, m, d] = parts(iso);
  return new Date(Date.UTC(y, m - 1, d));
}

/** 27.12.2026 in Turkish, Dec 27, 2026 in English. */
export function formatDate(iso: string, language: Language): string {
  if (language === 'tr') {
    const [y, m, d] = parts(iso);
    return `${pad(d)}.${pad(m)}.${y}`;
  }
  return new Intl.DateTimeFormat(LOCALES.en, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(utcDate(iso));
}

/** Full date for screen readers: "27 Aralık 2026 Pazar". */
export function longDate(iso: string, language: Language): string {
  return new Intl.DateTimeFormat(LOCALES[language], {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(utcDate(iso));
}

export function monthTitle(iso: string, language: Language): string {
  return new Intl.DateTimeFormat(LOCALES[language], { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(utcDate(iso));
}

/** Short weekday names in the order the calendar shows them. */
export function weekdayNames(language: Language): string[] {
  const first = weekStart(language);
  const format = new Intl.DateTimeFormat(LOCALES[language], { weekday: 'short', timeZone: 'UTC' });
  // 2026-12-06 is a Sunday.
  return Array.from({ length: 7 }, (_, i) => format.format(utcDate(addDays('2026-12-06', first + i))));
}
