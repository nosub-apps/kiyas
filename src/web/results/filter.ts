import type { FirmId, Fuel, Gear, Offer } from '../../shared/offer';
import { segmentOf, type Segment } from '../../shared/segment';

export type SortOrder = 'price-asc' | 'price-desc' | 'deposit-asc' | 'firm';
export const SORT_ORDERS: readonly SortOrder[] = ['price-asc', 'price-desc', 'deposit-asc', 'firm'];

/** An offer as the site holds it: with the branch it came from. */
export type ResultOffer = Offer & { branchKey: string };

export interface FilterState {
  gear: Gear | 'all';
  fuels: Set<Fuel>;
  segments: Set<Segment>;
  firms: Set<FirmId>;
  branches: Set<string>;
  maxPrice: number | null;
  maxDeposit: number | null;
  minKmPerDay: number | null;
  driverAge: number | null;
  licenseYears: number | null;
  sort: SortOrder;
}

export function emptyFilters(): FilterState {
  return {
    gear: 'all',
    fuels: new Set(),
    segments: new Set(),
    firms: new Set(),
    branches: new Set(),
    maxPrice: null,
    maxDeposit: null,
    minKmPerDay: null,
    driverAge: null,
    licenseYears: null,
    sort: 'price-asc',
  };
}

/** Kilometres allowed per day, whether the firm states a daily or a whole-rental limit. */
export function kmPerDay(o: Offer, days: number): number | null {
  if (!o.mileage) return null;
  return o.mileage.per === 'day' ? o.mileage.km : Math.floor(o.mileage.km / Math.max(1, days));
}

/** Whole days billed for a rental; a started day counts, as the firms count it. */
export function rentalDays(pickupMillis: number, dropoffMillis: number): number {
  return Math.max(1, Math.ceil((dropoffMillis - pickupMillis) / 86_400_000));
}

const atMost = (value: number | null, limit: number | null) => limit === null || value === null || value <= limit;
const atLeast = (value: number | null, limit: number | null) => limit === null || value === null || value >= limit;

/**
 * An empty set or null means "no restriction". A firm that doesn't state a value (deposit,
 * mileage, age) is not hidden for it: the card says the firm doesn't show it.
 */
export function applyFilters<T extends ResultOffer>(offers: T[], f: FilterState, days = 1): T[] {
  const kept = offers.filter(
    (o) =>
      (f.gear === 'all' || o.gear === f.gear) &&
      (f.fuels.size === 0 || f.fuels.has(o.fuel)) &&
      (f.segments.size === 0 || f.segments.has(segmentOf(o.carClass, o.model))) &&
      (f.firms.size === 0 || f.firms.has(o.firm)) &&
      (f.branches.size === 0 || f.branches.has(o.branchKey)) &&
      atMost(o.totalPrice, f.maxPrice) &&
      atMost(o.deposit, f.maxDeposit) &&
      atLeast(kmPerDay(o, days), f.minKmPerDay) &&
      atMost(o.minDriverAge, f.driverAge) &&
      atMost(o.minLicenseYears, f.licenseYears),
  );
  const byPrice = (a: Offer, b: Offer) => a.totalPrice - b.totalPrice;
  const sorters: Record<SortOrder, (a: Offer, b: Offer) => number> = {
    'price-asc': byPrice,
    'price-desc': (a, b) => b.totalPrice - a.totalPrice,
    // Offers without a stated deposit go last: an unknown is not a zero.
    'deposit-asc': (a, b) => (a.deposit ?? Infinity) - (b.deposit ?? Infinity) || byPrice(a, b),
    firm: (a, b) => a.firm.localeCompare(b.firm) || byPrice(a, b),
  };
  return [...kept].sort(sorters[f.sort]);
}

/** Values that appear in the results, so the filter shows only choices that can match. */
export function availableValues(offers: ResultOffer[]) {
  return {
    branches: [...new Set(offers.map((o) => o.branchKey))],
    highestPrice: offers.reduce((m, o) => Math.max(m, o.totalPrice), 0),
    fuels: [...new Set(offers.map((o) => o.fuel))],
    segments: [...new Set(offers.map((o) => segmentOf(o.carClass, o.model)))],
    firms: [...new Set(offers.map((o) => o.firm))],
    gears: [...new Set(offers.map((o) => o.gear))],
  };
}

export function savingPercent(o: Offer): number | null {
  if (!o.listPrice || o.listPrice <= o.totalPrice) return null;
  return Math.round((1 - o.totalPrice / o.listPrice) * 100);
}
