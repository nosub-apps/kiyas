import { describe, expect, it } from 'vitest';
import { addDays, addMonths, formatDate, monthGrid, monthTitle, weekdayNames, weekStart } from '../src/web/search/calendar';

describe('calendar', () => {
  it('writes dates the way each language reads them', () => {
    expect(formatDate('2026-12-27', 'tr')).toBe('27.12.2026');
    expect(formatDate('2026-01-05', 'tr')).toBe('05.01.2026');
    expect(formatDate('2026-12-27', 'en')).toBe('Dec 27, 2026');
  });

  it('names months and weekdays in the chosen language', () => {
    expect(monthTitle('2026-12-27', 'tr')).toBe('Aralık 2026');
    expect(monthTitle('2026-12-27', 'en')).toBe('December 2026');
    expect(weekdayNames('tr')[0]).toBe('Pzt');
    expect(weekdayNames('en')[0]).toBe('Sun');
  });

  it('starts weeks on Monday in Turkish and Sunday in English', () => {
    expect(weekStart('tr')).toBe(1);
    expect(weekStart('en')).toBe(0);
    // 1 December 2026 is a Tuesday.
    const tr = monthGrid('2026-12-15', 1);
    expect(tr).toHaveLength(42);
    expect(tr[0]).toEqual({ date: '2026-11-30', inMonth: false });
    expect(tr[1]).toEqual({ date: '2026-12-01', inMonth: true });
    expect(monthGrid('2026-12-15', 0)[0].date).toBe('2026-11-29');
  });

  it('crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addMonths('2026-12-27', 1)).toBe('2027-01-01');
    expect(addMonths('2026-01-31', -1)).toBe('2025-12-01');
  });
});
