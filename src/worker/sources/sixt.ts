import { emptyDetails, type FirmResult, type Offer, type SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';
import { splitLocal } from '../../shared/query-time';
import { fuelFromText, gearFromText, parseAmount } from '../../shared/vehicle-terms';
import { attr, cookieHeader, httpsUrl, looksLikeBotWall, splitAt, text } from '../html';
import { decodeBase64Utf8, phpNumber, phpString } from './php-serialized';
import { fetchText, type Source, type SourceContext } from './source';

const HOME = 'https://www.sixt.com.tr/';

function json<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function parseSixtOffers(html: string): Offer[] {
  const offers: Offer[] = [];
  for (const piece of splitAt(html, /<div class="offers__item"/)) {
    const head = piece.slice(0, piece.indexOf('>', piece.indexOf('data-names')) + 1);
    const props = json<{ gear?: string; fuel?: string; type?: string }>(attr(head, 'data-offers-item-props'));
    if (!props) continue;
    const names = json<{ title?: string }>(attr(head, 'data-names'));
    const details = json<{ total?: string }>(attr(head, 'data-offers-item-details'));
    const ecommerce = json<{ item_category2?: string; currency?: string }>(attr(head, 'data-ecommerce-item'));
    const carDataB64 = /name="carData"\s+value="([^"]+)"/.exec(piece)?.[1];
    const car = carDataB64 ? decodeBase64Utf8(carDataB64) : '';
    const typeLine = /class="card__type">([\s\S]*?)<\/span>/.exec(piece)?.[1];

    const days = phpNumber(car, 'rental_day') ?? 1;
    const total = phpNumber(car, 'pay_now_total_price') ?? parseAmount(details?.total ?? null);
    if (total === null) continue;
    const standardDaily = phpNumber(car, 'standard_price');
    const maxKm = phpNumber(car, 'max_km_contract');
    const maxKmDaily = phpNumber(car, 'max_km_daily');
    const image = /data-src="([^"]+)"/.exec(piece)?.[1];
    const modelLine = typeLine ? text(typeLine).split('|')[0].trim() : '';

    offers.push({
      ...emptyDetails(),
      firm: 'sixt',
      model: modelLine || names?.title?.trim() || phpString(car, 'title') || '',
      carClass: [ecommerce?.item_category2, props.type].filter(Boolean).join(' · '),
      gear: gearFromText(props.gear),
      fuel: fuelFromText(props.fuel),
      totalPrice: total,
      listPrice: standardDaily !== null && standardDaily * days > total ? standardDaily * days : null,
      currency: ecommerce?.currency ?? 'TRY',
      deposit: phpNumber(car, 'deposit_amount'),
      excess: phpNumber(car, 'exemption_amount'),
      minDriverAge: phpNumber(car, 'age'),
      minLicenseYears: phpNumber(car, 'min_license_age'),
      extraKmPrice: phpNumber(car, 'add_km_amount'),
      imageUrl: httpsUrl(image),
      mileage: maxKmDaily ? { km: maxKmDaily, per: 'day' } : maxKm ? { km: maxKm, per: 'rental' } : null,
      url: HOME,
      urlNeedsNewSearch: true,
    });
  }
  return offers;
}

function sixtDate(local: string): { date: string; time: string } {
  const p = splitLocal(local);
  return { date: `${p.day}.${p.month}.${p.year}`, time: `${p.hour}:${p.minute}` };
}

export const sixtSource: Source = {
  firm: 'sixt',
  async search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult> {
    const branch = target.branches.sixt;
    if (!branch) return { firm: 'sixt', status: 'no-branch' };

    // The search form is protected by a session cookie and a CSRF token from the home page.
    const home = await fetchText(ctx, HOME);
    if (looksLikeBotWall(home.body_)) return { firm: 'sixt', status: 'error', message: 'bot-wall' };
    const token = attr(/<input[^>]*name="_token"[^>]*>/.exec(home.body_)?.[0] ?? '', 'value');
    if (!token) return { firm: 'sixt', status: 'error', message: 'form-changed' };

    const pick = sixtDate(query.pickup);
    const drop = sixtDate(query.dropoff);
    const form = new URLSearchParams({
      _token: token,
      pTime: pick.time,
      rTime: drop.time,
      pStationId: branch.id,
      rStationId: branch.id,
      pSname: branch.name,
      rSname: branch.name,
      pScode: branch.code,
      rScode: branch.code,
      pCountry: branch.country,
      rCountry: branch.country,
      abt: '1',
      tab: '',
      pDate: pick.date,
      rDate: drop.date,
    });
    const res = await fetchText(ctx, `${HOME}offerselect`, {
      method: 'POST',
      body: form.toString(),
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: cookieHeader(home.headers),
        Referer: HOME,
      },
    });
    // Sixt sends the visitor back to the home page when it has no price for the dates.
    if (res.status >= 300 && res.status < 400) return { firm: 'sixt', status: 'no-offers' };
    if (!res.ok) return { firm: 'sixt', status: 'error', message: `http-${res.status}` };
    const offers = parseSixtOffers(res.body_);
    return offers.length ? { firm: 'sixt', status: 'ok', offers } : { firm: 'sixt', status: 'no-offers' };
  },
};
