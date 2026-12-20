import { emptyDetails, type FirmResult, type Offer, type SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';
import { fuelFromAcriss, fuelFromText, gearFromText } from '../../shared/vehicle-terms';
import { httpsUrl, looksLikeBotWall } from '../html';
import { fetchText, type Source, type SourceContext } from './source';

const SITE = 'https://www.europcar.com.tr';
// Europcar's own front-end packs the search into the URL with this key; it ships in their public JavaScript.
const URL_KEY_HEX = '2B7E151628AED2A6ABF7158809CF4F3CEF4359D8D580AA4F7F036D6F04FC6A94';

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(hex.match(/../g) ?? [], (b) => parseInt(b, 16));
}

function base64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function europcarSearchUrl(stationId: string, pickup: string, dropoff: string, iv?: Uint8Array<ArrayBuffer>): Promise<string> {
  const params = { pickupLocation: stationId, pickupDateTime: `${pickup}:00`, dropoffDateTime: `${dropoff}:00` };
  const key = await crypto.subtle.importKey('raw', hexToBytes(URL_KEY_HEX), 'AES-CBC', false, ['encrypt']);
  const vector = iv ?? crypto.getRandomValues(new Uint8Array(16));
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-CBC', iv: vector }, key, new TextEncoder().encode(JSON.stringify(params))),
  );
  const joined = new Uint8Array(vector.length + cipher.length);
  joined.set(vector);
  joined.set(cipher, vector.length);
  return `${SITE}/rezervasyon/araclar?id=${base64Url(joined)}`;
}

/** Next.js streams page data inside self.__next_f.push([1,"..."]) script calls. */
export function flightData(html: string): string {
  const parts: string[] = [];
  const re = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  for (let m = re.exec(html); m; m = re.exec(html)) parts.push(JSON.parse(`"${m[1]}"`) as string);
  return parts.join('');
}

interface EuropcarVehicle {
  provisionAmount?: number | null;
  totalPriceWebWithTaxPromotionCampaign?: number;
  totalPriceStationWithTax?: number;
  currencyCode?: string;
  vehicleGroup?: {
    title?: string;
    vehicleClassName?: string;
    vehicleBodyName?: string;
    gearTypeName?: string;
    fuelTypeName?: string;
    sipCode?: string;
    driverMinAge?: number;
    driverLicenseAge?: number;
    imageInfo?: { image?: string };
  };
}

interface VehiclesProps {
  vehicles: EuropcarVehicle[];
  noResultsMessage?: string | null;
  error?: unknown;
}

function findProps(node: unknown): VehiclesProps | null {
  if (!node || typeof node !== 'object') return null;
  if (!Array.isArray(node) && Array.isArray((node as VehiclesProps).vehicles)) return node as VehiclesProps;
  for (const child of Object.values(node as Record<string, unknown>)) {
    const found = findProps(child);
    if (found) return found;
  }
  return null;
}

export function parseEuropcarVehicles(html: string): VehiclesProps | null {
  const data = flightData(html);
  for (const line of data.split('\n')) {
    if (!line.includes('"vehicles":[')) continue;
    const colon = line.indexOf(':');
    try {
      const found = findProps(JSON.parse(line.slice(colon + 1)));
      if (found) return found;
    } catch {
      // A row that is not JSON is skipped; the next one may hold the list.
    }
  }
  return null;
}

export function europcarOffers(props: VehiclesProps, url: string): Offer[] {
  const offers: Offer[] = [];
  for (const v of props.vehicles) {
    const g = v.vehicleGroup ?? {};
    const total = v.totalPriceWebWithTaxPromotionCampaign;
    if (typeof total !== 'number') continue;
    const fuelByName = fuelFromText(g.fuelTypeName);
    const station = v.totalPriceStationWithTax;
    offers.push({
      ...emptyDetails(),
      firm: 'europcar',
      model: (g.title ?? '').trim(),
      carClass: [g.vehicleClassName, g.vehicleBodyName].filter(Boolean).join(' · '),
      gear: gearFromText(g.gearTypeName),
      fuel: fuelByName !== 'unknown' ? fuelByName : fuelFromAcriss(g.sipCode),
      totalPrice: total,
      listPrice: typeof station === 'number' && station > total ? station : null,
      currency: v.currencyCode ?? 'TRY',
      deposit: v.provisionAmount ?? null,
      minDriverAge: g.driverMinAge ?? null,
      minLicenseYears: g.driverLicenseAge ?? null,
      imageUrl: httpsUrl(g.imageInfo?.image),
      url,
      urlNeedsNewSearch: false,
    });
  }
  return offers;
}

export const europcarSource: Source = {
  firm: 'europcar',
  async search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult> {
    const branch = target.branches.europcar;
    if (!branch) return { firm: 'europcar', status: 'no-branch' };
    const url = await europcarSearchUrl(branch.id, query.pickup, query.dropoff);
    const res = await fetchText(ctx, url);
    if (looksLikeBotWall(res.body_)) return { firm: 'europcar', status: 'error', message: 'bot-wall' };
    if (!res.ok) return { firm: 'europcar', status: 'error', message: `http-${res.status}` };
    const props = parseEuropcarVehicles(res.body_);
    if (!props) return { firm: 'europcar', status: 'error', message: 'page-changed' };
    const offers = europcarOffers(props, url);
    return offers.length
      ? { firm: 'europcar', status: 'ok', offers }
      : { firm: 'europcar', status: 'no-offers', message: props.noResultsMessage ?? undefined };
  },
};
