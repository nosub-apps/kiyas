import { emptyDetails, type FirmResult, type Offer, type SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';
import { fuelFromAcriss, fuelFromText, gearFromText, parseAmount } from '../../shared/vehicle-terms';
import { attr, httpsUrl, looksLikeBotWall, splitAt, text } from '../html';
import { fetchText, type Source, type SourceContext } from './source';

const SITE = 'https://www.enterprise.com.tr';

export function enterpriseSearchUrl(slug: string, pickup: string, dropoff: string): string {
  const q = `dropOffLocation=${encodeURIComponent(slug)}&start=${pickup}&end=${dropoff}&age=&campaign`;
  return `${SITE}/rezervasyon/arasonuc/${encodeURIComponent(slug)}?${q}`;
}

/** The page lists, once for all cars, the services its prices leave out. */
function pageWideExclusions(html: string): string[] {
  const block = /Fiyata Dahil Olmayan Hizmetler\s*<\/div>\s*<div[^>]*>([\s\S]*?)<\/div>/i.exec(html)?.[1] ?? '';
  const m = /(.+?)\s+hizmetlerimiz fiyata dahil değildir/i.exec(text(block));
  if (!m) return [];
  return m[1]
    .split(/,| ve /)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s[0].toLocaleUpperCase('tr-TR') + s.slice(1));
}

export function parseEnterpriseOffers(html: string, url: string): Offer[] {
  const excluded = pageWideExclusions(html);
  const offers: Offer[] = [];
  for (const piece of splitAt(html, /<div data-order="\d+"/)) {
    const button = /<a[^>]*car__list-item-selectBtn[^>]*>/.exec(piece)?.[0];
    if (!button) continue;
    const total = parseAmount(attr(button, 'data-totalamount'));
    if (total === null) continue;
    const grand = parseAmount(attr(button, 'data-grandtotal'));
    const kmPerDay = /(\d[\d.]*)\s*km\s*\/\s*gün/i.exec(piece)?.[1];
    const extraKm = /([\d.,]+)\s*₺\s*KM Başına Aşım/i.exec(piece)?.[1];
    const image = /data-src="(https:\/\/website-car-images[^"]+)"/.exec(piece)?.[1];
    const byName = fuelFromText(attr(button, 'data-fueltype'));
    offers.push({
      ...emptyDetails(),
      firm: 'enterprise',
      model: (attr(button, 'data-carname') ?? '').trim(),
      carClass: attr(button, 'data-vehicleclass') ?? '',
      gear: gearFromText(attr(button, 'data-transmissiontype')),
      fuel: byName !== 'unknown' ? byName : fuelFromAcriss(attr(button, 'data-vehiclegroup')),
      totalPrice: total,
      listPrice: grand !== null && grand > total ? grand : null,
      currency: 'TRY',
      deposit: parseAmount(attr(button, 'data-blokedprice')),
      minDriverAge: parseAmount(attr(button, 'data-minageforrental')),
      minLicenseYears: parseAmount(attr(button, 'data-minlicensedyear')),
      mileage: kmPerDay ? { km: parseAmount(kmPerDay) ?? 0, per: 'day' } : null,
      extraKmPrice: parseAmount(extraKm ?? null),
      imageUrl: httpsUrl(image),
      notIncluded: excluded,
      url,
      urlNeedsNewSearch: false,
    });
  }
  return offers;
}

export const enterpriseSource: Source = {
  firm: 'enterprise',
  async search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult> {
    const branch = target.branches.enterprise;
    if (!branch) return { firm: 'enterprise', status: 'no-branch' };
    const url = enterpriseSearchUrl(branch.slug, query.pickup, query.dropoff);
    const res = await fetchText(ctx, url, { redirect: 'follow' });
    if (looksLikeBotWall(res.body_)) return { firm: 'enterprise', status: 'error', message: 'bot-wall' };
    if (!res.ok) return { firm: 'enterprise', status: 'error', message: `http-${res.status}` };
    const offers = parseEnterpriseOffers(res.body_, url);
    return offers.length ? { firm: 'enterprise', status: 'ok', offers } : { firm: 'enterprise', status: 'no-offers' };
  },
};
