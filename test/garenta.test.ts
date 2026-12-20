import { describe, expect, it } from 'vitest';
import { garentaSearchUrl } from '../src/shared/garenta';
import { LOCATIONS } from '../src/shared/locations';

const IST = { branchId: '30e4350a-84e2-47de-afb0-a1347454080e', locationId: '0661ed1e-48d2-428a-6535-08dd394ce1b3', name: 'İstanbul Havalimanı' };

describe('garentaSearchUrl', () => {
  it('builds the results address Garenta itself uses, with Turkey times as Unix seconds', () => {
    // Recorded from garenta.com: 20.12.2026 16:00 -> 21.12.2026 16:00 at Istanbul Airport.
    expect(garentaSearchUrl(IST, { pickup: '2026-12-20T16:00', dropoff: '2026-12-21T16:00' })).toBe(
      'https://www.garenta.com/tr/ara?branchId=30e4350a-84e2-47de-afb0-a1347454080e&locationId=0661ed1e-48d2-428a-6535-08dd394ce1b3' +
        '&arrivalBranchId=30e4350a-84e2-47de-afb0-a1347454080e&arrivalLocationId=0661ed1e-48d2-428a-6535-08dd394ce1b3' +
        '&startTime=1797771600&endTime=1797858000',
    );
  });

  it('has a Garenta branch for the main airports', () => {
    for (const id of ['ist', 'saw', 'esb', 'adb']) {
      expect(LOCATIONS.find((l) => l.id === id)?.branches.garenta?.locationId).toMatch(/^[0-9a-f-]{36}$/);
    }
  });
});
