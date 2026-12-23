export type FirmId = 'sixt' | 'europcar' | 'enterprise' | 'hertz' | 'ziraatfilo' | 'windycar' | 'praticar' | 'greenmotion' | 'autohome' | 'zenta' | 'pandora';

export type Gear = 'manual' | 'automatic' | 'unknown';
export type Fuel = 'petrol' | 'diesel' | 'hybrid' | 'electric' | 'lpg' | 'unknown';

export type ExtraKind = 'insurance' | 'additionalDriver' | 'youngDriver';

/** A paid add-on the firm lists for this car, priced for the whole rental in the offer's currency. */
export interface Extra {
  kind: ExtraKind;
  name: string;
  description: string | null;
  price: number;
  /** Daily price, when the firm charges per day. */
  perDay: number | null;
}

export interface Offer {
  firm: FirmId;
  model: string;
  carClass: string;
  gear: Gear;
  fuel: Fuel;
  /** Lowest total price the firm's own page shows to everyone (online payment discount included). */
  totalPrice: number;
  /** Undiscounted total the page shows next to it, if any. */
  listPrice: number | null;
  currency: string;
  deposit: number | null;
  /** Damage excess (muafiyet) the driver still pays with the included cover. */
  excess: number | null;
  minDriverAge: number | null;
  minLicenseYears: number | null;
  /** Kilometre allowance, per day or for the whole rental. */
  mileage: { km: number; per: 'day' | 'rental' } | null;
  /** Fee per kilometre over the limit. */
  extraKmPrice: number | null;
  /** Picture on the firm's own server; the visitor's browser loads it from there. */
  imageUrl: string | null;
  included: string[];
  notIncluded: string[];
  url: string;
  /** Price as the firm shows it, when it isn't in lira and totalPrice is a conversion. */
  quotedPrice?: { amount: number; currency: string };
  /** Extra cover, additional and young driver fees, when the firm lists them with the cars. */
  extras?: Extra[];
  /** True when the firm's page cannot be opened with the search already filled in. */
  urlNeedsNewSearch: boolean;
}

export interface SearchQuery {
  /** Branch key from data/locations.json; the car is returned to the same branch. */
  branch: string;
  /** Local Turkish time, `YYYY-MM-DDTHH:mm`. */
  pickup: string;
  dropoff: string;
}

export type FirmResult =
  | { firm: FirmId; status: 'ok'; offers: Offer[] }
  | { firm: FirmId; status: 'no-branch' }
  | { firm: FirmId; status: 'no-offers'; message?: string }
  | { firm: FirmId; status: 'error'; message: string };

export function emptyDetails(): Pick<
  Offer,
  'listPrice' | 'deposit' | 'excess' | 'minDriverAge' | 'minLicenseYears' | 'mileage' | 'extraKmPrice' | 'imageUrl' | 'included' | 'notIncluded'
> {
  return {
    listPrice: null,
    deposit: null,
    excess: null,
    minDriverAge: null,
    minLicenseYears: null,
    mileage: null,
    extraKmPrice: null,
    imageUrl: null,
    included: [],
    notIncluded: [],
  };
}
