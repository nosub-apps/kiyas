import { emptyDetails, type Extra, type FirmResult, type Fuel, type Gear, type Offer, type SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';
import { makeExtra, sortExtras } from '../extras';
import { httpsUrl } from '../html';
import type { Source, SourceContext } from './source';
import { BROWSER_UA } from './source';

export const ZIRAATFILO_SITE = 'https://www.ziraatfilo.com.tr';
const API = 'https://api.ziraatfilo.com.tr/api';

interface ZiraatVehicle {
  id?: string;
  code?: string;
  driver_license_year?: number | null;
  driver_age?: number | null;
  fuel?: string;
  transmission?: number;
  provision_price?: number | null;
  price?: { total_price?: number; total_discount?: number | null };
  daily_max_km?: number | null;
  km_limit?: number | null;
  photos?: { title?: string; image?: string }[];
  vehicle_class?: string;
  case_type?: number;
}

// Codes and labels as the site's own booking page names them.
const FUELS: Record<string, Fuel> = { R: 'petrol', D: 'diesel', Q: 'diesel', H: 'hybrid', I: 'hybrid', E: 'electric', C: 'electric', L: 'lpg', S: 'lpg' };
const GEARS: Record<number, Gear> = { 1: 'manual', 2: 'automatic' };
const CLASSES: Record<string, string> = { eco: 'Ekonomik', middle: 'Orta', upper: 'Üst', premium: 'Premium' };
const BODIES: Record<number, string> = { 1: 'Sedan', 2: 'Hatchback', 3: 'SUV', 5: 'Station Wagon', 8: 'Crossover', 11: 'Panelvan', 12: 'MPV', 13: 'Minibüs' };

function count(n: unknown): number | null {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
}

export function parseZiraatVehicles(json: unknown): Offer[] {
  const list = (json as { data?: ZiraatVehicle[] } | null)?.data;
  if (!Array.isArray(list)) return [];
  const offers: Offer[] = [];
  for (const v of list) {
    const total = count(v.price?.total_price);
    if (total === null) continue;
    const discount = count(v.price?.total_discount);
    const models = (v.photos ?? []).map((p) => p.title?.trim()).filter((t): t is string => !!t);
    const body = v.case_type !== undefined ? BODIES[v.case_type] : undefined;
    const daily = count(v.daily_max_km);
    const rental = count(v.km_limit);
    offers.push({
      ...emptyDetails(),
      firm: 'ziraatfilo',
      model: models.length ? `${models.slice(0, 3).join(', ')} veya benzeri` : (v.code ?? ''),
      carClass: [CLASSES[v.vehicle_class ?? ''] ?? v.vehicle_class ?? '', body].filter(Boolean).join(' · '),
      gear: GEARS[v.transmission ?? 0] ?? 'unknown',
      fuel: FUELS[(v.fuel ?? '').toUpperCase()] ?? 'unknown',
      totalPrice: total,
      listPrice: discount !== null ? total + discount : null,
      currency: 'TRY',
      deposit: count(v.provision_price),
      minDriverAge: count(v.driver_age),
      minLicenseYears: count(v.driver_license_year),
      mileage: daily !== null ? { km: daily, per: 'day' } : rental !== null ? { km: rental, per: 'rental' } : null,
      imageUrl: httpsUrl(v.photos?.[0]?.image),
      url: `${ZIRAATFILO_SITE}/`,
      urlNeedsNewSearch: true,
    });
  }
  return offers;
}

interface ZiraatService {
  name?: string;
  code?: string;
  description?: string;
  price?: number;
  unit_price?: number;
  is_daily?: boolean;
  is_insurance?: boolean;
}

/** The price breakdown the booking page asks for once a car is picked; its add-ons are the branch's, not the car's. */
export function parseZiraatExtras(json: unknown): Extra[] {
  const list = (json as { data?: { additional_services?: ZiraatService[] } } | null)?.data?.additional_services;
  if (!Array.isArray(list)) return [];
  return sortExtras(
    list.map((sv) =>
      makeExtra({
        name: sv.name ?? '',
        price: count(sv.price),
        perDay: sv.is_daily ? count(sv.unit_price) : null,
        description: sv.description ?? null,
        code: sv.code ?? '',
        insurance: sv.is_insurance === true,
      }),
    ),
  );
}

/** The API reads the clock time as Turkish time and ignores the zone suffix, so the local time goes in as is. */
export function ziraatDate(local: string): string {
  return `${local}:00.000Z`;
}

export const ziraatfiloSource: Source = {
  firm: 'ziraatfilo',
  async search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult> {
    const branch = target.branches.ziraatfilo;
    if (!branch) return { firm: 'ziraatfilo', status: 'no-branch' };
    const filter = {
      pickOffice: branch.id,
      dropOffice: branch.id,
      dropAnotherOffice: false,
      pickDate: ziraatDate(query.pickup),
      dropDate: ziraatDate(query.dropoff),
      usePromoCode: false,
      promoCode: null,
    };
    const post = (path: string, body: object) =>
      ctx.fetch(`${API}${path}`, {
        method: 'POST',
        headers: { 'User-Agent': BROWSER_UA, 'Content-Type': 'application/json', Origin: ZIRAATFILO_SITE },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(ctx.timeoutMs),
      });
    const res = await post('/booking/list', { ...filter, currency: 'TRY', locale: 'tr' });
    if (!res.ok) return { firm: 'ziraatfilo', status: 'error', message: `http-${res.status}` };
    const json = await res.json().catch(() => null);
    const offers = parseZiraatVehicles(json);
    if (!offers.length) return { firm: 'ziraatfilo', status: 'no-offers' };

    // Only prices the picked car; nothing is booked until the driver's details are sent.
    const first = (json as { data?: ZiraatVehicle[] }).data?.find((v) => v.id)?.id;
    if (first) {
      const chart = await post('/booking/calculate-chart', {
        ...filter,
        selectedSippGroupId: first,
        selectedAdditionalServices: [],
        campaignId: null,
        currency: 'TRY',
        fysIdentity: null,
        origin: null,
        locale: 'tr',
      }).catch(() => null);
      const extras = chart?.ok ? parseZiraatExtras(await chart.json().catch(() => null)) : [];
      if (extras.length) for (const o of offers) o.extras = extras;
    }
    return { firm: 'ziraatfilo', status: 'ok', offers };
  },
};
