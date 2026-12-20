import { describe, expect, it } from 'vitest';
import { localToUtcMillis, splitLocal, validateQuery } from '../src/shared/query-time';

const now = Date.UTC(2026, 11, 20, 9, 0); // 20 Dec 2026 12:00 in Turkey

describe('validateQuery', () => {
  const ok = { locationId: 'ist', pickup: '2027-01-10T10:00', dropoff: '2027-01-13T10:00' };

  it('accepts a normal rental', () => {
    expect(validateQuery(ok, now)).toBeNull();
  });

  it('rejects malformed input', () => {
    expect(validateQuery({ ...ok, pickup: '10.01.2027' }, now)).toBe('bad-format');
    expect(validateQuery({ ...ok, locationId: '' }, now)).toBe('bad-format');
  });

  it('rejects a return before the pick-up', () => {
    expect(validateQuery({ ...ok, dropoff: '2027-01-09T10:00' }, now)).toBe('dropoff-before-pickup');
  });

  it('rejects a pick-up in the past', () => {
    expect(validateQuery({ ...ok, pickup: '2026-12-20T11:00' }, now)).toBe('pickup-in-past');
  });

  it('rejects rentals longer than 90 days', () => {
    expect(validateQuery({ ...ok, dropoff: '2027-05-01T10:00' }, now)).toBe('too-long');
  });
});

describe('time helpers', () => {
  it('treats input as Turkish time (UTC+3)', () => {
    expect(localToUtcMillis('2026-12-20T12:00')).toBe(now);
  });

  it('throws on a malformed value', () => {
    expect(() => splitLocal('yarın')).toThrow();
  });
});
