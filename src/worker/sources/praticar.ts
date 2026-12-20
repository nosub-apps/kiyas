import { emptyDetails, type FirmResult, type Offer, type SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';
import { localToUtcMillis, splitLocal } from '../../shared/query-time';
import { fuelFromText, gearFromText } from '../../shared/vehicle-terms';
import { httpsUrl } from '../html';
import { BROWSER_UA, type Source, type SourceContext } from './source';

export const PRATICAR_SITE = 'https://www.praticar.com';
const API = 'https://apigw.praticar.com';

interface PraticarVehicle {
  priceInfo?: { netPrice?: number; discountedPrice?: number };
  vehicleInfo?: {
    vehicleDescription?: string;
    image?: string;
    transmissionTypeStr?: string;
    fuelTypeStr?: string;
    segmentStr?: string;
    carCase?: number;
    currency?: string;
    minAge?: number;
    minLicenseAge?: number;
    guaranteeAmount?: number;
    maxKm?: number | null;
    excessKmPrice?: number | null;
  };
}

// Body types as the site's own filter names them.
const BODIES: Record<number, string> = { 1: 'Hatchback', 2: 'Sedan', 3: 'SUV', 9: 'Crossover', 15: 'MPV' };

function positive(n: unknown): number | null {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
}

/** "27.12.2026 10:00", the clock time the site's own search sends. */
export function praticarDate(local: string): string {
  const p = splitLocal(local);
  return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`;
}

/** The site's results page for the same search; it reads the branch the same way the API does. */
export function praticarSearchUrl(branch: { branchId: string; locationId: string }, q: Pick<SearchQuery, 'pickup' | 'dropoff'>): string {
  const params = new URLSearchParams({
    branchId: branch.branchId,
    locationId: branch.locationId,
    startTime: String(localToUtcMillis(q.pickup) / 1000),
    endTime: String(localToUtcMillis(q.dropoff) / 1000),
  });
  return `${PRATICAR_SITE}/ara?${params}`;
}

export function parsePraticarVehicles(json: unknown, url: string): Offer[] {
  const list = (json as { data?: { vehicles?: PraticarVehicle[] } } | null)?.data?.vehicles;
  if (!Array.isArray(list)) return [];
  const offers: Offer[] = [];
  for (const v of list) {
    const total = positive(v.priceInfo?.discountedPrice) ?? positive(v.priceInfo?.netPrice);
    if (total === null) continue;
    const net = positive(v.priceInfo?.netPrice);
    const info = v.vehicleInfo ?? {};
    const model = info.vehicleDescription?.trim();
    const km = positive(info.maxKm);
    offers.push({
      ...emptyDetails(),
      firm: 'praticar',
      model: model ? `${model} veya benzeri` : '',
      carClass: [info.segmentStr, info.carCase !== undefined ? BODIES[info.carCase] : undefined].filter(Boolean).join(' · '),
      gear: gearFromText(info.transmissionTypeStr),
      fuel: fuelFromText(info.fuelTypeStr),
      totalPrice: total,
      listPrice: net !== null && net > total ? net : null,
      currency: info.currency ?? 'TRY',
      deposit: positive(info.guaranteeAmount),
      minDriverAge: positive(info.minAge),
      minLicenseYears: positive(info.minLicenseAge),
      mileage: km !== null ? { km, per: 'day' } : null,
      extraKmPrice: positive(info.excessKmPrice),
      imageUrl: httpsUrl(info.image),
      url,
      urlNeedsNewSearch: false,
    });
  }
  return offers;
}

export const praticarSource: Source = {
  firm: 'praticar',
  async search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult> {
    const branch = target.branches.praticar;
    if (!branch) return { firm: 'praticar', status: 'no-branch' };
    const res = await ctx.fetch(`${API}/Search`, {
      method: 'POST',
      headers: { 'User-Agent': BROWSER_UA, 'Content-Type': 'application/json', Origin: PRATICAR_SITE, 'Accept-Language': 'tr-TR' },
      body: JSON.stringify({
        branchId: branch.branchId,
        locationId: branch.locationId,
        arrivalBranchId: null,
        arrivalLocationId: null,
        pickupDate: praticarDate(query.pickup),
        dropoffDate: praticarDate(query.dropoff),
      }),
      signal: AbortSignal.timeout(ctx.timeoutMs),
    });
    if (!res.ok) return { firm: 'praticar', status: 'error', message: `http-${res.status}` };
    const body = (await res.json().catch(() => null)) as { data?: unknown; message?: string | null } | null;
    const offers = parsePraticarVehicles(body, praticarSearchUrl(branch, query));
    if (offers.length) return { firm: 'praticar', status: 'ok', offers };
    // "Alış şube seçilen tarih ve saatte çalışmamaktadır." and the like come back as text.
    return { firm: 'praticar', status: 'no-offers', ...(body?.message ? { message: body.message } : {}) };
  },
};
