import { emptyDetails, type FirmResult, type Offer, type SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';
import { splitLocal } from '../../shared/query-time';
import { acrissClass, fuelFromAcriss, parseAmount } from '../../shared/vehicle-terms';
import { cookieHeader, httpsUrl, mergeCookies } from '../html';
import { BROWSER_UA, type Source, type SourceContext } from './source';

export const PANDORA_SITE = 'https://www.pandorarentacar.com';
/** The Central Bank's daily rates; Pandora prices only in euros. */
const TCMB_RATES = 'https://www.tcmb.gov.tr/kurlar/today.xml';

interface PandoraVehicle {
  catCode?: string;
  totalPrice?: number | string;
  transmissionTypeId?: number;
  fuelTypeId?: number;
  minDriverAge?: number;
  minLicenseAge?: number;
  brandModel?: { brandName?: string; modelName?: string; imgSrc?: string };
}

/** Euro selling rate (döviz satış) from the Central Bank's today.xml. */
export function euroRate(xml: string): number | null {
  const block = /<Currency[^>]*CurrencyCode="EUR"[^>]*>([\s\S]*?)<\/Currency>/.exec(xml)?.[1] ?? '';
  const rate = Number(/<ForexSelling>([\d.]+)<\/ForexSelling>/.exec(block)?.[1]);
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

export function parsePandoraVehicles(json: unknown, eurToTry: number): Offer[] {
  const result = (json as { result?: { vehicleList?: unknown; currency?: string } } | null)?.result;
  const raw = result?.vehicleList;
  const list = (Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw) : []) as PandoraVehicle[];
  const rate = result?.currency === 'TRY' ? 1 : eurToTry;
  const offers: Offer[] = [];
  for (const v of list) {
    const total = parseAmount(v.totalPrice);
    if (total === null || total <= 0) continue;
    const model = [v.brandModel?.brandName, v.brandModel?.modelName].filter(Boolean).join(' ').trim();
    offers.push({
      ...emptyDetails(),
      firm: 'pandora',
      model: model ? `${model} veya benzeri` : '',
      carClass: acrissClass(v.catCode),
      gear: v.transmissionTypeId === 1 ? 'automatic' : v.transmissionTypeId === 3 ? 'manual' : 'unknown',
      fuel: v.fuelTypeId === 1 ? 'diesel' : v.fuelTypeId === 2 ? 'petrol' : fuelFromAcriss(v.catCode),
      totalPrice: Math.round(total * rate),
      currency: 'TRY',
      ...(rate !== 1 ? { quotedPrice: { amount: total, currency: result?.currency ?? 'EUR' } } : {}),
      minDriverAge: typeof v.minDriverAge === 'number' && v.minDriverAge > 0 ? v.minDriverAge : null,
      minLicenseYears: typeof v.minLicenseAge === 'number' && v.minLicenseAge > 0 ? v.minLicenseAge : null,
      imageUrl: httpsUrl(v.brandModel?.imgSrc),
      url: `${PANDORA_SITE}/`,
      urlNeedsNewSearch: true,
    });
  }
  return offers;
}

export function pandoraSearchFields(locationId: string, q: Pick<SearchQuery, 'pickup' | 'dropoff'>): Record<string, string> {
  const pick = splitLocal(q.pickup);
  const drop = splitLocal(q.dropoff);
  return {
    firstLocationId: locationId,
    secondLocationId: locationId,
    dateFrom: `${pick.day}.${pick.month}.${pick.year}`,
    timeFrom: `${pick.hour}:${pick.minute}`,
    dateTo: `${drop.day}.${drop.month}.${drop.year}`,
    timeTo: `${drop.hour}:${drop.minute}`,
  };
}

export const pandoraSource: Source = {
  firm: 'pandora',
  async search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult> {
    const branch = target.branches.pandora;
    if (!branch) return { firm: 'pandora', status: 'no-branch' };
    const call = (url: string, init: RequestInit, extra: Record<string, string>) =>
      ctx.fetch(url, { ...init, headers: { 'User-Agent': BROWSER_UA, Referer: `${PANDORA_SITE}/`, ...extra }, redirect: 'manual', signal: AbortSignal.timeout(ctx.timeoutMs) });
    const rateText = call(TCMB_RATES, {}, {}).then((r) => (r.ok ? r.text() : ''), () => '');

    // The home page form leads to the results page, whose script asks for the cars with the token it was given.
    const home = await call(`${PANDORA_SITE}/`, {}, {});
    if (!home.ok) return { firm: 'pandora', status: 'error', message: `http-${home.status}` };
    let cookie = cookieHeader(home.headers);
    const formToken = /name="token" value="([0-9a-f]+)"/.exec(await home.text())?.[1];
    if (!formToken) return { firm: 'pandora', status: 'error', message: 'no-token' };

    const fields = pandoraSearchFields(branch.id, query);
    const form = new URLSearchParams({
      r_first_location_id: fields.firstLocationId,
      r_second_location_id: fields.secondLocationId,
      date_from: fields.dateFrom,
      time_from: fields.timeFrom,
      date_to: fields.dateTo,
      time_to: fields.timeTo,
      do: 'search_vehicles',
      token: formToken,
    });
    const page = await call(`${PANDORA_SITE}/reservation`, { method: 'POST', body: form }, { Cookie: cookie });
    if (!page.ok) return { firm: 'pandora', status: 'error', message: `http-${page.status}` };
    cookie = mergeCookies(cookie, cookieHeader(page.headers));
    const token = /token: "([0-9a-f]+)"/.exec(await page.text())?.[1];
    if (!token) return { firm: 'pandora', status: 'no-offers' };

    const body = new URLSearchParams({ ...fields, sortType: 'asc', token });
    const list = await call(`${PANDORA_SITE}/reservation/search-vehicles`, { method: 'POST', body }, { 'X-Requested-With': 'XMLHttpRequest', Cookie: cookie });
    if (!list.ok) return { firm: 'pandora', status: 'error', message: `http-${list.status}` };
    const json = (await list.json().catch(() => null)) as { result?: { error?: boolean; errorMsg?: string; currency?: string } } | null;
    if (json?.result?.error) return { firm: 'pandora', status: 'no-offers', ...(json.result.errorMsg ? { message: json.result.errorMsg } : {}) };

    const rate = json?.result?.currency === 'TRY' ? 1 : euroRate(await rateText);
    if (rate === null) return { firm: 'pandora', status: 'error', message: 'no-rate' };
    const offers = parsePandoraVehicles(json, rate);
    return offers.length ? { firm: 'pandora', status: 'ok', offers } : { firm: 'pandora', status: 'no-offers' };
  },
};
