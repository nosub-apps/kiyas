import { emptyDetails, type FirmResult, type Offer, type SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';
import { splitLocal } from '../../shared/query-time';
import { acrissClass, fuelFromAcriss, fuelFromText, gearFromAcriss, gearFromText, parseAmount } from '../../shared/vehicle-terms';
import { makeExtra, sortExtras } from '../extras';
import { cookieHeader } from '../html';
import { BROWSER_UA, type Source, type SourceContext } from './source';

export const ZENTA_SITE = 'https://www.zentamobility.com';

interface ZentaCar {
  car_name?: string;
  sipp?: string;
  transmission?: string;
  fuel?: string;
  total_rental?: string;
  office_price?: string;
  currency?: string;
  provision?: string;
  km_limit?: string;
  driver_age?: string;
  driving_license_age?: string;
  image_path?: string;
  days?: string | number;
  Services?: ZentaService[] | string;
}

interface ZentaService {
  service_name?: string;
  service_title?: string;
  service_desc?: string;
  service_total_price?: string | number;
}

/** Service prices are totals for the rental; the list carries the day count next to them. */
function zentaExtras(car: ZentaCar) {
  let services: unknown = car.Services;
  if (typeof services === 'string') {
    try {
      services = JSON.parse(services);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(services)) return [];
  const days = positive(parseAmount(car.days));
  return sortExtras(
    (services as ZentaService[]).map((sv) => {
      const price = positive(parseAmount(sv.service_total_price));
      return makeExtra({
        name: sv.service_title ?? '',
        price,
        perDay: price !== null && days !== null ? price / days : null,
        description: sv.service_desc ?? null,
        code: sv.service_name ?? '',
      });
    }),
  );
}

function positive(n: number | null): number | null {
  return n !== null && n > 0 ? n : null;
}

// Names come as "RENAULT-CLİO-OTOMATİK-BENZİN"; gear and fuel have their own fields.
// Brand names mix Turkish İ with Latin I, so both lower to a dotted i.
function modelOf(name: string): string {
  const words = name
    .replace(/[-&]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !/^(OTOMAT[İI]K|MANUEL|BENZ[İI]N|D[İI]ZEL|HYBRID|H[İI]BR[İI]T|LPG)$/i.test(w));
  const model = words.map((w) => (w.length > 3 ? w[0] + w.slice(1).replace(/İ/g, 'i').toLowerCase() : w)).join(' ');
  return model ? `${model} veya benzeri` : '';
}

export function zentaSearchUrl(officeId: string, q: Pick<SearchQuery, 'pickup' | 'dropoff'>): string {
  const pick = splitLocal(q.pickup);
  const drop = splitLocal(q.dropoff);
  const params = new URLSearchParams({
    Pickup_ID: officeId,
    Pickup_Date: `${pick.day}.${pick.month}.${pick.year}`,
    Pickup_Time: `${pick.hour}:${pick.minute}`,
    PickOff_Date: `${drop.day}.${drop.month}.${drop.year}`,
    PickOff_Time: `${drop.hour}:${drop.minute}`,
    Arac_Tipi_Ara: 'Hepsi',
    Currency: 'TL',
    Lng_X: 'TR',
    Kampanya_Kodu: '',
    Drop_Off_ID: officeId,
  });
  return `${ZENTA_SITE}/AracSecimi.Aspx?${params}`;
}

export function parseZentaCars(json: unknown, url: string): Offer[] {
  const list = (json as { Table?: ZentaCar[] } | null)?.Table;
  if (!Array.isArray(list)) return [];
  const offers: Offer[] = [];
  for (const car of list) {
    const total = positive(parseAmount(car.total_rental));
    if (total === null) continue;
    const office = positive(parseAmount(car.office_price));
    const gear = gearFromText(car.transmission);
    const fuel = fuelFromText(car.fuel);
    const km = positive(parseAmount(car.km_limit));
    const image = car.image_path && !/^no-image/i.test(car.image_path) && /^[\w.-]+$/.test(car.image_path) ? car.image_path : null;
    offers.push({
      ...emptyDetails(),
      firm: 'zenta',
      model: modelOf(car.car_name ?? ''),
      carClass: acrissClass(car.sipp),
      gear: gear === 'unknown' ? gearFromAcriss(car.sipp) : gear,
      fuel: fuel === 'unknown' ? fuelFromAcriss(car.sipp) : fuel,
      totalPrice: total,
      // The higher price is what the office charges when paid there.
      listPrice: office !== null && office > total ? office : null,
      currency: car.currency === 'TL' || !car.currency ? 'TRY' : car.currency,
      deposit: positive(parseAmount(car.provision)),
      minDriverAge: positive(parseAmount(car.driver_age)),
      minLicenseYears: positive(parseAmount(car.driving_license_age)),
      mileage: km !== null ? { km, per: 'rental' } : null,
      imageUrl: image ? `${ZENTA_SITE}/Files/img/Car-Images/${image}` : null,
      extras: zentaExtras(car),
      url,
      urlNeedsNewSearch: false,
    });
  }
  return offers;
}

export const zentaSource: Source = {
  firm: 'zenta',
  async search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult> {
    const branch = target.branches.zenta;
    if (!branch) return { firm: 'zenta', status: 'no-branch' };
    const url = zentaSearchUrl(branch.id, query);
    const call = (u: string, init: RequestInit, extra: Record<string, string>) =>
      ctx.fetch(u, { ...init, headers: { 'User-Agent': BROWSER_UA, ...extra }, redirect: 'manual', signal: AbortSignal.timeout(ctx.timeoutMs) });

    // The results page stores the search in its session and carries a one-time key its own script
    // sends back to fetch the cars.
    const page = await call(url, {}, {});
    if (!page.ok) return { firm: 'zenta', status: 'error', message: `http-${page.status}` };
    const cookie = cookieHeader(page.headers);
    const key = /let sfcc = '([A-Z0-9]*)'/.exec(await page.text())?.[1];
    if (!key) return { firm: 'zenta', status: 'no-offers' };

    const body = new URLSearchParams({ captcha: key, e: 'searchfreecars' });
    const list = await call(`${ZENTA_SITE}/Ajax.aspx`, { method: 'POST', body }, { 'X-Requested-With': 'XMLHttpRequest', Referer: url, Cookie: cookie });
    if (!list.ok) return { firm: 'zenta', status: 'error', message: `http-${list.status}` };
    const offers = parseZentaCars(await list.json().catch(() => null), url);
    return offers.length ? { firm: 'zenta', status: 'ok', offers } : { firm: 'zenta', status: 'no-offers' };
  },
};
