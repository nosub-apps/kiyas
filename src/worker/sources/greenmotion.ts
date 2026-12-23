import { emptyDetails, type Extra, type FirmResult, type Offer, type SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';
import { splitLocal } from '../../shared/query-time';
import { acrissClass, fuelFromAcriss, fuelFromText, gearFromText } from '../../shared/vehicle-terms';
import { makeExtra, sortExtras } from '../extras';
import { cookieHeader, httpsUrl, mergeCookies } from '../html';
import { BROWSER_UA, type Source, type SourceContext } from './source';

export const GREENMOTION_SITE = 'https://greenmotion.com.tr';
const BOOKING = 'https://booking.greenmotion.com.tr';
/** The site's own id for searches started on greenmotion.com.tr. */
const SOURCE_ID = '15';

interface GreenMotionVehicle {
  name?: string;
  image?: string;
  currency?: string;
  total_pp?: number;
  original_price?: number;
  insurance_deposit?: number;
  fuel?: string;
  acriss?: string;
  transmission?: string;
}

function positive(n: unknown): number | null {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
}

/** Names come as "Renault Clio, Otomatik veya benzeri, Benzinli"; the firm's notes after the model are dropped. */
function modelOf(name: string): string {
  const model = name.split(/,| veya benzeri| or similar/i)[0].trim();
  return model ? `${model} veya benzeri` : '';
}

export function parseGreenMotionVehicles(json: unknown): Offer[] {
  const list = (json as { data?: GreenMotionVehicle[] } | null)?.data;
  if (!Array.isArray(list)) return [];
  const offers: Offer[] = [];
  for (const v of list) {
    const total = positive(v.total_pp);
    if (total === null) continue;
    const original = positive(v.original_price);
    const fuel = fuelFromText(v.fuel);
    offers.push({
      ...emptyDetails(),
      firm: 'greenmotion',
      model: modelOf(v.name ?? ''),
      carClass: acrissClass(v.acriss),
      gear: gearFromText(v.transmission?.split(' ')[0]),
      fuel: fuel === 'unknown' ? fuelFromAcriss(v.acriss) : fuel,
      totalPrice: total,
      listPrice: original !== null && original > total ? original : null,
      currency: v.currency ?? 'TRY',
      deposit: positive(v.insurance_deposit),
      imageUrl: httpsUrl(v.image),
      url: `${GREENMOTION_SITE}/`,
      urlNeedsNewSearch: true,
    });
  }
  return offers;
}

interface GreenMotionExtra {
  name?: string;
  description?: string;
  category?: string;
  price_per_day?: number;
  total_price?: number;
  prepay_total_price?: number;
}

/** The quote's add-ons; the booking page offers the same list with every car. */
export function parseGreenMotionExtras(json: unknown): Extra[] {
  const list = (json as { data?: GreenMotionExtra[] } | null)?.data;
  if (!Array.isArray(list)) return [];
  return sortExtras(
    list.map((x) =>
      makeExtra({
        name: x.name ?? '',
        price: positive(x.prepay_total_price) ?? positive(x.total_price),
        perDay: positive(x.price_per_day),
        description: x.description ?? null,
        insurance: /insurance/i.test(x.category ?? ''),
      }),
    ),
  );
}

export function greenMotionQuoteForm(locationId: string, q: Pick<SearchQuery, 'pickup' | 'dropoff'>): URLSearchParams {
  const pick = splitLocal(q.pickup);
  const drop = splitLocal(q.dropoff);
  return new URLSearchParams({
    cancel_donation: 'false',
    source_id: SOURCE_ID,
    force_user_location: 'GB',
    locale: 'tr',
    start_date: `${pick.year}-${pick.month}-${pick.day}`,
    start_time: `${pick.hour}:${pick.minute}`,
    end_date: `${drop.year}-${drop.month}-${drop.day}`,
    end_time: `${drop.hour}:${drop.minute}`,
    pickup_location_id: locationId,
    dropoff_location_id: locationId,
    // The firm asks for an age; 30 needs no young-driver fee, and each car's own limit is shown anyway.
    age: '30',
    referral_parameters: '{}',
    landing_query: '',
  });
}

export const greenmotionSource: Source = {
  firm: 'greenmotion',
  async search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult> {
    const branch = target.branches.greenmotion;
    if (!branch) return { firm: 'greenmotion', status: 'no-branch' };
    const headers = { 'User-Agent': BROWSER_UA, Accept: 'application/json', Origin: GREENMOTION_SITE, Referer: `${GREENMOTION_SITE}/` };
    const call = (url: string, init: RequestInit, cookie: string) =>
      ctx.fetch(url, { ...init, headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}) }, redirect: 'manual', signal: AbortSignal.timeout(ctx.timeoutMs) });

    // The booking site makes a quote first, then lists its cars; the three steps share one session.
    const entry = await call(`${BOOKING}/quote-entry`, { method: 'POST', body: greenMotionQuoteForm(branch.id, query) }, '');
    if (!entry.ok) return { firm: 'greenmotion', status: 'error', message: `http-${entry.status}` };
    let cookie = cookieHeader(entry.headers);
    const { id } = ((await entry.json().catch(() => ({}))) as { id?: string });
    if (!id) return { firm: 'greenmotion', status: 'no-offers' };

    const next = await call(`${BOOKING}/quote-entry/continue/${encodeURIComponent(id)}`, {}, cookie);
    if (next.status === 422) return { firm: 'greenmotion', status: 'no-offers' };
    if (!next.ok) return { firm: 'greenmotion', status: 'error', message: `http-${next.status}` };
    cookie = mergeCookies(cookie, cookieHeader(next.headers));
    const { redirect } = ((await next.json().catch(() => ({}))) as { redirect?: string });
    const quote = /^\/quotes\/([A-Za-z0-9_-]+)/.exec(redirect ?? '')?.[1];
    if (!quote) return { firm: 'greenmotion', status: 'no-offers' };

    const [list, extrasRes] = await Promise.all([
      call(`${BOOKING}/checkout-api/quotes/${quote}/vehicles`, {}, cookie),
      call(`${BOOKING}/checkout-api/quotes/${quote}/extras`, {}, cookie).catch(() => null),
    ]);
    if (!list.ok) return { firm: 'greenmotion', status: 'error', message: `http-${list.status}` };
    const offers = parseGreenMotionVehicles(await list.json().catch(() => null));
    if (!offers.length) return { firm: 'greenmotion', status: 'no-offers' };
    const extras = extrasRes?.ok ? parseGreenMotionExtras(await extrasRes.json().catch(() => null)) : [];
    if (extras.length) for (const o of offers) o.extras = extras;
    return { firm: 'greenmotion', status: 'ok', offers };
  },
};
