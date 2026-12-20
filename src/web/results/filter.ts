import type { FirmId, Fuel, Gear, Offer } from '../../shared/offer';
import { segmentOf, type Segment } from '../../shared/segment';

export type SortOrder = 'price-asc' | 'price-desc' | 'deposit-asc' | 'firm';
export const SORT_ORDERS: readonly SortOrder[] = ['price-asc', 'price-desc', 'deposit-asc', 'firm'];

export interface FilterState {
  gear: Gear | 'all';
  fuels: Set<Fuel>;
  segments: Set<Segment>;
  firms: Set<FirmId>;
  sort: SortOrder;
}

export function emptyFilters(): FilterState {
  return { gear: 'all', fuels: new Set(), segments: new Set(), firms: new Set(), sort: 'price-asc' };
}

/** An empty set means "no restriction" for that filter. */
export function applyFilters(offers: Offer[], f: FilterState): Offer[] {
  const kept = offers.filter(
    (o) =>
      (f.gear === 'all' || o.gear === f.gear) &&
      (f.fuels.size === 0 || f.fuels.has(o.fuel)) &&
      (f.segments.size === 0 || f.segments.has(segmentOf(o.carClass, o.model))) &&
      (f.firms.size === 0 || f.firms.has(o.firm)),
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
export function availableValues(offers: Offer[]) {
  return {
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
