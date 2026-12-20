import { emptyDetails, type FirmResult, type Offer, type SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';
import { splitLocal } from '../../shared/query-time';
import { fuelFromText, gearFromText, parseAmount } from '../../shared/vehicle-terms';
import { httpsUrl, looksLikeBotWall, splitAt, text } from '../html';
import { fetchText, type Source, type SourceContext } from './source';

const SITE = 'https://www.hertz.com.tr';

function listItems(fragment: string): string[] {
  return [...fragment.matchAll(/<li>[\s\S]*?<span>([^<]+)<\/span>\s*<\/li>/g)].map((m) => text(m[1]));
}

export function parseHertzOffers(html: string): Offer[] {
  const offers: Offer[] = [];
  for (const piece of splitAt(html, /<div id="ContentPlaceHolder1_rptVehicles_pnlVehicle_\d+">/)) {
    const total = parseAmount(/<strong class="price"[^>]*>([^<]+)<\/strong>/.exec(piece)?.[1]);
    if (total === null) continue;
    const old = parseAmount(/<span class="oldPrice"[^>]*>([^<]+)<\/span>/.exec(piece)?.[1]);
    const group = text(/<span class="vehicle-type">([\s\S]*?)<\/span>/.exec(piece)?.[1] ?? '');
    const model = text(/<h1>([\s\S]*?)<\/h1>/.exec(piece)?.[1] ?? '');
    const features = /<div class="features[\s\S]*?<ul>([\s\S]*?)<\/ul>/.exec(piece)?.[1] ?? '';
    const featureTexts = [...features.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => text(m[1]));
    const included = /icons-green_check[\s\S]*?<ul>([\s\S]*?)<\/ul>/.exec(piece)?.[1] ?? '';
    const excluded = /icons-red_x[\s\S]*?<ul>([\s\S]*?)<\/ul>/.exec(piece)?.[1] ?? '';
    const image = /<img[^>]*class="car-info"[^>]*src="([^"]+)"/.exec(piece)?.[1];
    offers.push({
      ...emptyDetails(),
      firm: 'hertz',
      imageUrl: httpsUrl(image),
      model: model ? `${model} veya benzeri` : '',
      carClass: group.split(',')[0].trim(),
      gear: gearFromText(featureTexts.find((f) => /vites/i.test(f))),
      fuel: fuelFromText(featureTexts.find((f) => !/vites/i.test(f))),
      totalPrice: total,
      listPrice: old !== null && old > total ? old : null,
      currency: 'TRY',
      included: listItems(included),
      notIncluded: listItems(excluded),
      url: `${SITE}/`,
      urlNeedsNewSearch: true,
    });
  }
  return offers;
}

function hertzDate(local: string): { date: string; time: string } {
  const p = splitLocal(local);
  return { date: `${p.day}.${p.month}.${p.year}`, time: `${p.hour}:${p.minute}` };
}

export const hertzSource: Source = {
  firm: 'hertz',
  async search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult> {
    const branch = target.branches.hertz;
    if (!branch) return { firm: 'hertz', status: 'no-branch' };
    const pick = hertzDate(query.pickup);
    const drop = hertzDate(query.dropoff);
    // The site keeps the search in a cookie that its vehicle page reads.
    const searchData = JSON.stringify({
      so: branch.id, eo: '-1', sid: '0', sd: pick.date, ed: drop.date, ow: '1',
      st: pick.time, et: drop.time, pt: '1', rid: '0', op: 'true', pc: '',
    });
    const res = await fetchText(ctx, `${SITE}/Reservation/Vehicles.aspx`, {
      headers: { Cookie: `search-data=${encodeURIComponent(searchData)}` },
    });
    if (looksLikeBotWall(res.body_)) return { firm: 'hertz', status: 'error', message: 'bot-wall' };
    if (res.status >= 300 && res.status < 400) return { firm: 'hertz', status: 'no-offers' };
    if (!res.ok) return { firm: 'hertz', status: 'error', message: `http-${res.status}` };
    const offers = parseHertzOffers(res.body_);
    return offers.length ? { firm: 'hertz', status: 'ok', offers } : { firm: 'hertz', status: 'no-offers' };
  },
};
