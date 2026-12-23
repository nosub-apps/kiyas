import { emptyDetails, type Extra, type FirmResult, type Offer, type SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';
import { splitLocal } from '../../shared/query-time';
import { fuelFromText, gearFromText, parseAmount } from '../../shared/vehicle-terms';
import { makeExtra, sortExtras } from '../extras';
import { attr, cookieHeader, httpsUrl, mergeCookies, text } from '../html';
import { BROWSER_UA, type Source, type SourceContext } from './source';

export const AUTOHOME_SITE = 'https://www.autohome.com.tr';

interface AutoHomeCar {
  id?: number | string;
  arac_adi?: string;
  arac_resmi?: string;
  yakit?: string;
  sanziman?: string;
  sinif?: string;
  provizyon?: string;
  toplam_km?: number;
  toplam_tutar?: string;
  toplam_tutar_orig?: string;
  has_discount?: boolean;
}

const CLASS_NAMES: Record<string, string> = { ECONOMIC: 'Ekonomik', COMFORT: 'Konfor', SUV: 'SUV', PREMIUM: 'Premium', LUXURY: 'Lüks' };

function positive(n: number | null): number | null {
  return n !== null && n > 0 ? n : null;
}

const NOT_MODEL = /^(benz[iİI]nl[iİI]|benz[iİI]n|d[iİI]zel|otomat[iİI]k|manuel|hybr[iİI]d|h[iİI]br[iİI]t|elektr[iİI]k|lpg)$/i;

/**
 * Some names come as "HYUNDAI BAYON BENZİN OTOMATİK VEYA BENZERİ": gear and fuel have their own
 * fields and "or similar" is added back once. Capital words longer than three letters are
 * title-cased (brand names use the Latin I, so İ and I both lower to i); shorter ones are usually brands like BMW.
 */
export function autoHomeModel(name: string): string {
  const words = name
    .replace(/\s+veya\s+benzer[iİI]\s*$/i, '')
    .split(/\s+/)
    .filter((w) => w && !NOT_MODEL.test(w));
  const shouting = !/\p{Ll}/u.test(words.join(''));
  const model = words.map((w) => (shouting && w.length > 3 ? w[0] + w.slice(1).replace(/İ/g, 'i').toLowerCase() : w)).join(' ');
  return model ? `${model} veya benzeri` : '';
}

// The list page offers its campaign price to every visitor with one click, so that price counts as public.
export function parseAutoHomeCars(json: unknown): Offer[] {
  const list = (json as { mesaj?: AutoHomeCar[] } | null)?.mesaj;
  if (!Array.isArray(list)) return [];
  const offers: Offer[] = [];
  for (const car of list) {
    const total = positive(parseAmount(car.toplam_tutar));
    if (total === null) continue;
    const original = positive(parseAmount(car.toplam_tutar_orig));
    const cls = (car.sinif ?? '').trim();
    offers.push({
      ...emptyDetails(),
      firm: 'autohome',
      model: autoHomeModel(car.arac_adi ?? ''),
      carClass: CLASS_NAMES[cls.toUpperCase()] ?? cls,
      gear: gearFromText(car.sanziman),
      fuel: fuelFromText(car.yakit),
      totalPrice: car.has_discount ? total : (original ?? total),
      listPrice: car.has_discount && original !== null && original > total ? original : null,
      currency: 'TRY',
      deposit: positive(parseAmount(car.provizyon)),
      mileage: typeof car.toplam_km === 'number' && car.toplam_km > 0 ? { km: car.toplam_km, per: 'rental' } : null,
      imageUrl: httpsUrl(car.arac_resmi),
      url: `${AUTOHOME_SITE}/`,
      urlNeedsNewSearch: true,
    });
  }
  return offers;
}

/**
 * The extras page lists each add-on as a checkbox carrying its daily and total price. Cover and
 * driver fees were the same for every car class tried; winter tyres differ, but those are left out.
 */
export function parseAutoHomeExtras(html: string): Extra[] {
  const extras: (Extra | null)[] = [];
  const inputs = /<input[^>]*class="extras"[^>]*>/g;
  let m: RegExpExecArray | null;
  while ((m = inputs.exec(html))) {
    const tag = m[0];
    const card = html.slice(m.index, html.indexOf('</label>', m.index));
    const desc = /<span style="font-size:10px;">([\s\S]*?)<\/span>/.exec(card)?.[1];
    extras.push(
      makeExtra({
        name: attr(tag, 'data-productname') ?? '',
        price: positive(parseAmount(attr(tag, 'data-totalamount'))),
        perDay: positive(parseAmount(attr(tag, 'data-amount'))),
        description: desc ? text(desc) : null,
        insurance: /data-category="guvence"/.test(html.slice(html.lastIndexOf('<div', m.index - 1), m.index)),
      }),
    );
  }
  return sortExtras(extras);
}

export function autoHomeSearchForm(branch: { id: string; name: string; airport: boolean }, q: Pick<SearchQuery, 'pickup' | 'dropoff'>): FormData {
  const pick = splitLocal(q.pickup);
  const drop = splitLocal(q.dropoff);
  const form = new FormData();
  const fields: [string, string][] = [
    ['procode', ''],
    ['inputCode', ''],
    ['departureLocationName', branch.name],
    ['departureLocation', branch.id],
    ['departureAirport', branch.airport ? '1' : '0'],
    ['dropLocationName', branch.name],
    ['dropLocation', branch.id],
    ['dropAirport', branch.airport ? '1' : '0'],
    ['startDate', `${pick.day}.${pick.month}.${pick.year}`],
    ['startHour', `${pick.hour}:${pick.minute}`],
    ['endDate', `${drop.day}.${drop.month}.${drop.year}`],
    ['endHour', `${drop.hour}:${drop.minute}`],
    ['deliverlocation', 'on'],
  ];
  for (const [k, v] of fields) form.append(k, v);
  return form;
}

export const autohomeSource: Source = {
  firm: 'autohome',
  async search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult> {
    const branch = target.branches.autohome;
    if (!branch) return { firm: 'autohome', status: 'no-branch' };
    const call = (path: string, init: RequestInit, extra: Record<string, string>) =>
      ctx.fetch(`${AUTOHOME_SITE}${path}`, {
        ...init,
        headers: { 'User-Agent': BROWSER_UA, Referer: `${AUTOHOME_SITE}/`, ...extra },
        redirect: 'manual',
        signal: AbortSignal.timeout(ctx.timeoutMs),
      });

    // The site keeps the search in its session: the home page gives the session and its form token,
    // the search is posted to it, and the car list is read from the same session.
    const home = await call('/', {}, {});
    if (!home.ok) return { firm: 'autohome', status: 'error', message: `http-${home.status}` };
    let cookie = cookieHeader(home.headers);
    const token = /<meta name="csrf-token" content="([^"]+)"/.exec(await home.text())?.[1];
    if (!token) return { firm: 'autohome', status: 'error', message: 'no-token' };
    const ajax = { 'X-CSRF-TOKEN': token, 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' };

    const search = await call('/ajax/search', { method: 'POST', body: autoHomeSearchForm(branch, query) }, { ...ajax, Cookie: cookie });
    if (!search.ok) return { firm: 'autohome', status: 'error', message: `http-${search.status}` };
    cookie = mergeCookies(cookie, cookieHeader(search.headers));
    const answer = (await search.json().catch(() => ({}))) as { cevap?: string; mesaj?: string };
    if (answer.cevap !== '1') return { firm: 'autohome', status: 'no-offers', ...(answer.mesaj ? { message: answer.mesaj } : {}) };

    const list = await call('/ajax/car-list', {}, { ...ajax, Cookie: cookie });
    if (!list.ok) return { firm: 'autohome', status: 'error', message: `http-${list.status}` };
    const json = await list.json().catch(() => null);
    const offers = parseAutoHomeCars(json);
    if (!offers.length) return { firm: 'autohome', status: 'no-offers' };

    // Picking a car only moves the session to the extras page; nothing is booked before the driver's details.
    const first = (json as { mesaj?: AutoHomeCar[] }).mesaj?.find((c) => c.id !== undefined)?.id;
    if (first !== undefined) {
      const pick = new FormData();
      pick.append('car_id', String(first));
      pick.append('use_discount', '1');
      const picked = await call('/ajax/selected-car', { method: 'POST', body: pick }, { ...ajax, Cookie: cookie }).catch(() => null);
      if (picked?.ok) {
        cookie = mergeCookies(cookie, cookieHeader(picked.headers));
        const page = await call('/ekstralar', {}, { Cookie: cookie }).catch(() => null);
        const extras = page?.ok ? parseAutoHomeExtras(await page.text()) : [];
        if (extras.length) for (const o of offers) o.extras = extras;
      }
    }
    return { firm: 'autohome', status: 'ok', offers };
  },
};
