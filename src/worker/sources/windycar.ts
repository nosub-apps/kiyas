import { emptyDetails, type FirmResult, type Offer, type SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';
import { splitLocal } from '../../shared/query-time';
import { fuelFromText, gearFromText, parseAmount } from '../../shared/vehicle-terms';
import { attr, httpsUrl, looksLikeBotWall, splitAt, text } from '../html';
import { fetchText, type Source, type SourceContext } from './source';

export const WINDYCAR_SITE = 'https://www.windycar.com.tr';
/**
 * The site keeps the visitor's currency in this cookie; "9E" is its encoding of Turkish lira.
 * Without it a visitor from outside Turkey, such as a Cloudflare server, is shown US dollars.
 */
const LIRA_COOKIE = 'Currency=9E';

function windyDate(local: string): { date: string; time: string } {
  const p = splitLocal(local);
  return { date: `${p.day}.${p.month}.${p.year}`, time: `${p.hour}:${p.minute}` };
}

export function windycarSearchUrl(branchId: string, q: Pick<SearchQuery, 'pickup' | 'dropoff'>): string {
  const pick = windyDate(q.pickup);
  const drop = windyDate(q.dropoff);
  const params = new URLSearchParams({
    ActiveLangID: '1', Lang: 'tr', PickupLocation: branchId, remember2: 'on', DropLocation: '0',
    StartDate: pick.date, PickTime: pick.time, EndDate: drop.date, DropTime: drop.time, couponCode: '',
  });
  return `${WINDYCAR_SITE}/Kirala?${params}`;
}

function itemText(piece: string, cls: string): string {
  const m = new RegExp(`<li class="${cls}">([\\s\\S]*?)</li>`).exec(piece);
  return m ? text(m[1]) : '';
}

export function parseWindycarOffers(html: string, url: string): Offer[] {
  const offers: Offer[] = [];
  for (const piece of splitAt(html, /<li class="liitem"/)) {
    const head = /^<li[^>]*>/.exec(piece)?.[0] ?? '';
    // Cars the branch has run out of stay on the page marked "Müsait Değil".
    if (attr(head, 'data-available') !== '1') continue;
    const later = parseAmount(/pay-on-delivery">[\s\S]*?<strong>([^<]+)<\/strong>/.exec(piece)?.[1]);
    const prices = [...piece.matchAll(/<div class="total_payment_item[^"]*">[\s\S]*?<strong>\s*([\d.,]+)\s*₺/g)].map((m) => parseAmount(m[1]));
    const now = prices.filter((n): n is number => n !== null).sort((a, b) => a - b)[0] ?? later;
    if (!now) continue;
    const header = /<div class="car_list_header">([\s\S]*?)<\/div>/.exec(piece)?.[1] ?? '';
    const group = text(/<span class="group">([\s\S]*?)<\/span>/.exec(header)?.[1] ?? '');
    const model = text((/<strong>([\s\S]*?)<\/strong>/.exec(header)?.[1] ?? '').replace(/<span[\s\S]*?<\/span>/g, ''));
    const body = itemText(piece, 'case');
    const licence = /(\d+)\s*yaş\s*-\s*(\d+)\s*yıl/.exec(itemText(piece, 'driving_license'));
    const km = /:\s*([\d.,]+)\s*km/i.exec(itemText(piece, 'km_limit'));
    const included = /inclusive_service_modal[\s\S]*?<ul>([\s\S]*?)<\/ul>/.exec(piece)?.[1] ?? '';
    const image = /<div class="car_list_img">[\s\S]*?<img src="([^"]+)"/.exec(piece)?.[1];
    offers.push({
      ...emptyDetails(),
      firm: 'windycar',
      model: model ? `${model} veya benzeri` : '',
      carClass: [group, body].filter(Boolean).join(' · '),
      gear: gearFromText(itemText(piece, 'gear')),
      fuel: fuelFromText(itemText(piece, 'fuel')),
      totalPrice: now,
      listPrice: later !== null && later > now ? later : null,
      currency: 'TRY',
      deposit: parseAmount(attr(head, 'data-deposit')),
      minDriverAge: licence ? Number(licence[1]) : null,
      minLicenseYears: licence ? Number(licence[2]) : null,
      mileage: km ? { km: parseAmount(km[1]) ?? 0, per: 'rental' } : null,
      imageUrl: image ? httpsUrl(new URL(image, WINDYCAR_SITE).href) : null,
      included: [...included.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => text(m[1])).filter(Boolean),
      url,
      urlNeedsNewSearch: false,
    });
  }
  return offers;
}

export const windycarSource: Source = {
  firm: 'windycar',
  async search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult> {
    const branch = target.branches.windycar;
    if (!branch) return { firm: 'windycar', status: 'no-branch' };
    const url = windycarSearchUrl(branch.id, query);
    const res = await fetchText(ctx, url, { headers: { Cookie: LIRA_COOKIE } });
    if (looksLikeBotWall(res.body_)) return { firm: 'windycar', status: 'error', message: 'bot-wall' };
    if (!res.ok) return { firm: 'windycar', status: 'error', message: `http-${res.status}` };
    const offers = parseWindycarOffers(res.body_, url);
    return offers.length ? { firm: 'windycar', status: 'ok', offers } : { firm: 'windycar', status: 'no-offers' };
  },
};
