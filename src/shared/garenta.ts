import type { GarentaBranch } from './locations';
import { localToUtcMillis } from './query-time';
import type { SearchQuery } from './offer';

export const GARENTA_WEBSITE = 'https://www.garenta.com/tr';

/**
 * Garenta's prices can't be fetched (its API rejects scripted requests), but its results page
 * accepts the whole search in the address, so the visitor's own browser can open it directly.
 */
export function garentaSearchUrl(branch: GarentaBranch, query: Pick<SearchQuery, 'pickup' | 'dropoff'>): string {
  const params = new URLSearchParams({
    branchId: branch.branchId,
    locationId: branch.locationId,
    arrivalBranchId: branch.branchId,
    arrivalLocationId: branch.locationId,
    startTime: String(localToUtcMillis(query.pickup) / 1000),
    endTime: String(localToUtcMillis(query.dropoff) / 1000),
  });
  return `${GARENTA_WEBSITE}/ara?${params}`;
}
