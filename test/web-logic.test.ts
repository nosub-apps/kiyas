import { describe, expect, it } from 'vitest';
import { emptyDetails } from '../src/shared/offer';
import { AREAS, BRANCHES, findBranch } from '../src/shared/locations';
import { detectLanguage, translate } from '../src/web/i18n/i18n';
import { applyFilters, availableValues, emptyFilters, kmPerDay, rentalDays, savingPercent, type ResultOffer } from '../src/web/results/filter';
import { buildPlaces, expandPlaces, fold, MAX_BRANCHES, searchPlaces, spotOf } from '../src/web/search/places';
import { contrastRatio } from '../src/web/theme/contrast';
import { DARK, LIGHT, type Palette } from '../src/web/theme/tokens';
import { defaultDates } from '../src/web/search/defaults';

function offer(over: Partial<ResultOffer>): ResultOffer {
  return {
    branchKey: 'b1',
    ...emptyDetails(),
    firm: 'sixt',
    model: 'Fiat Egea',
    carClass: 'Orta',
    gear: 'manual',
    fuel: 'diesel',
    totalPrice: 1000,
    currency: 'TRY',
    url: 'https://example.test',
    urlNeedsNewSearch: false,
    ...over,
  };
}

const offers = [
  offer({ firm: 'sixt', totalPrice: 3000, deposit: 4000 }),
  offer({ firm: 'europcar', totalPrice: 1000, gear: 'automatic', fuel: 'petrol', carClass: 'Suv' }),
  offer({ firm: 'hertz', totalPrice: 2000, deposit: null, carClass: 'Ekonomik Grup' }),
  offer({ firm: 'enterprise', totalPrice: 2500, deposit: 1000 }),
];

describe('more filters', () => {
  const rich = [
    offer({ firm: 'sixt', totalPrice: 3000, deposit: 4000, minDriverAge: 25, minLicenseYears: 3, mileage: { km: 3000, per: 'rental' }, branchKey: 'a' }),
    offer({ firm: 'europcar', totalPrice: 1000, deposit: 9000, minDriverAge: 21, minLicenseYears: 1, mileage: { km: 250, per: 'day' }, branchKey: 'b' }),
    offer({ firm: 'hertz', totalPrice: 2000, branchKey: 'b' }),
  ];
  const f = emptyFilters();

  it('turns a whole-rental limit into a daily one', () => {
    expect(kmPerDay(rich[0], 3)).toBe(1000);
    expect(kmPerDay(rich[1], 3)).toBe(250);
    expect(kmPerDay(rich[2], 3)).toBeNull();
  });

  it('counts a started day as a whole day', () => {
    expect(rentalDays(0, 3 * 86_400_000)).toBe(3);
    expect(rentalDays(0, 3 * 86_400_000 + 60_000)).toBe(4);
    expect(rentalDays(0, 60_000)).toBe(1);
  });

  it('filters by branch, price, deposit, mileage, age and licence, keeping unknowns', () => {
    const firms = (x: ResultOffer[]) => x.map((o) => o.firm).sort();
    expect(firms(applyFilters(rich, { ...f, branches: new Set(['b']) }))).toEqual(['europcar', 'hertz']);
    expect(firms(applyFilters(rich, { ...f, maxPrice: 2000 }))).toEqual(['europcar', 'hertz']);
    expect(firms(applyFilters(rich, { ...f, maxDeposit: 5000 }))).toEqual(['hertz', 'sixt']);
    expect(firms(applyFilters(rich, { ...f, minKmPerDay: 500 }, 3))).toEqual(['hertz', 'sixt']);
    expect(firms(applyFilters(rich, { ...f, driverAge: 22 }))).toEqual(['europcar', 'hertz']);
    expect(firms(applyFilters(rich, { ...f, licenseYears: 2 }))).toEqual(['europcar', 'hertz']);
  });

  it('reports the branches and the highest price in the results', () => {
    const v = availableValues(rich);
    expect(v.branches.sort()).toEqual(['a', 'b']);
    expect(v.highestPrice).toBe(3000);
  });
});

describe('places', () => {
  const places = buildPlaces();

  it('folds Turkish letters and accents', () => {
    expect(fold('Esenboğa İÇ Hatlar Şişli')).toBe('esenboga ic hatlar sisli');
  });

  it('finds every Ankara branch, whatever the firm', () => {
    const names = searchPlaces(places, 'ankara').filter((p) => p.kind === 'branch').map((p) => `${p.firm} ${p.name.tr}`);
    expect(names).toContain('enterprise Ankara YHT Gar');
    expect(names).toContain('europcar Ankara Tren Garı');
    expect(names).toContain('garenta Ankara YHT Gar');
  });

  it('lists the city and airport first, and finds a branch by part of its name', () => {
    const found = searchPlaces(places, 'esenboga');
    expect(found[0].kind).toBe('airport');
    // Enterprise calls its Esenboğa branch "Ankara İç Hatlar (ESB)".
    expect(found.some((p) => p.firm === 'enterprise')).toBe(true);
    expect(searchPlaces(places, 'yht gar')[0].kind).toBe('spot');
  });

  it('offers cities and airports before anything is typed', () => {
    const kinds = new Set(searchPlaces(places, '').map((p) => p.kind));
    expect([...kinds].sort()).toEqual(['airport', 'city']);
  });

  it('expands chosen places to unique branches, keeping Garenta apart', () => {
    const city = places.find((p) => p.id === 'area:city-ankara')!;
    const one = places.find((p) => p.kind === 'branch' && p.keys[0] === city.keys[0])!;
    const { keys, linkKeys } = expandPlaces(places, [city.id, one.id]);
    expect(keys).toEqual(city.keys);
    expect(linkKeys).toEqual(city.linkKeys);
    expect(keys.every((k) => !k.startsWith('garenta:'))).toBe(true);
  });

  it('reads the spot of a branch the same way whichever firm wrote it', () => {
    expect(spotOf('Ankara YHT Gar', 'Ankara')).toBe('yht');
    expect(spotOf('ANKARA TREN GARI', 'Ankara')).toBe('yht');
    expect(spotOf('Ankara Yüksek Hızlı Tren Garı Şubesi', 'Ankara')).toBe('yht');
    expect(spotOf('İstanbul Kadıköy Tepe Nautilus AVM', 'İstanbul')).toBe('kadikoy');
    expect(spotOf('Umraniye Şehir Merkezi', 'İstanbul')).toBe('umraniye');
    expect(spotOf('Ankara Şehir Merkezi', 'Ankara')).toBeNull();
  });

  it('gathers every firm at Ankara YHT into one choice', () => {
    const spot = searchPlaces(places, 'ankara tren gari').find((p) => p.kind === 'spot')!;
    expect(spot.name.tr).toBe('Ankara YHT Gar');
    const firms = new Set(spot.keys.map((k) => k.split(':')[0]));
    for (const f of ['enterprise', 'europcar', 'ziraatfilo', 'windycar', 'praticar', 'autohome', 'zenta']) expect(firms.has(f)).toBe(true);
    expect(spot.linkKeys.some((k) => k.startsWith('garenta:'))).toBe(true);
  });

  it('makes a spot only where at least two firms meet, and never at an airport', () => {
    for (const p of places.filter((x) => x.kind === 'spot')) {
      const branches = [...p.keys, ...p.linkKeys];
      expect(new Set(branches.map((k) => k.split(':')[0])).size).toBeGreaterThanOrEqual(2);
    }
    expect(places.some((p) => p.kind === 'spot' && p.name.tr === 'İstanbul Ataşehir')).toBe(true);
  });

  it('offers "every branch" only for provinces small enough to search at once', () => {
    for (const p of places.filter((x) => x.kind === 'province')) expect(p.keys.length).toBeLessThanOrEqual(MAX_BRANCHES);
  });
});

describe('filters', () => {
  it('sorts by price by default', () => {
    expect(applyFilters(offers, emptyFilters()).map((o) => o.totalPrice)).toEqual([1000, 2000, 2500, 3000]);
  });

  it('sorts by price descending, by firm and by deposit', () => {
    expect(applyFilters(offers, { ...emptyFilters(), sort: 'price-desc' })[0].totalPrice).toBe(3000);
    expect(applyFilters(offers, { ...emptyFilters(), sort: 'firm' }).map((o) => o.firm)).toEqual([
      'enterprise', 'europcar', 'hertz', 'sixt',
    ]);
    // Unknown deposits go last.
    expect(applyFilters(offers, { ...emptyFilters(), sort: 'deposit-asc' }).map((o) => o.firm)).toEqual([
      'enterprise', 'sixt', 'europcar', 'hertz',
    ]);
  });

  it('filters by gear, fuel, class and firm', () => {
    expect(applyFilters(offers, { ...emptyFilters(), gear: 'automatic' })).toHaveLength(1);
    expect(applyFilters(offers, { ...emptyFilters(), fuels: new Set(['diesel']) })).toHaveLength(3);
    expect(applyFilters(offers, { ...emptyFilters(), segments: new Set(['suv']) })[0].firm).toBe('europcar');
    expect(applyFilters(offers, { ...emptyFilters(), firms: new Set(['hertz', 'sixt']) })).toHaveLength(2);
  });

  it('lists only the values present in the results', () => {
    const v = availableValues(offers);
    expect(v.gears.sort()).toEqual(['automatic', 'manual']);
    expect(v.segments).toContain('economy');
  });

  it('computes the discount against the list price', () => {
    expect(savingPercent(offer({ totalPrice: 5721, listPrice: 10896 }))).toBe(47);
    expect(savingPercent(offer({ listPrice: null }))).toBeNull();
    expect(savingPercent(offer({ totalPrice: 100, listPrice: 90 }))).toBeNull();
  });
});

describe('language', () => {
  it('opens in Turkish only for Turkish devices', () => {
    expect(detectLanguage(['tr-TR', 'en'])).toBe('tr');
    expect(detectLanguage(['de-DE', 'tr'])).toBe('en');
    expect(detectLanguage([])).toBe('en');
  });

  it('fills placeholders', () => {
    expect(translate('tr', 'firm.ok', { count: 3 })).toBe('3 araç');
    expect(translate('en', 'results.count', { shown: 2, total: 5 })).toBe('2 of 5 cars');
  });
});

describe('theme contrast (WCAG AA)', () => {
  const pairs: [keyof Palette, keyof Palette][] = [
    ['text', 'background'], ['text', 'surface'], ['text', 'surfaceRaised'],
    ['textMuted', 'background'], ['textMuted', 'surface'], ['textMuted', 'surfaceRaised'],
    ['link', 'surface'], ['link', 'background'], ['accentText', 'accent'],
    ['success', 'surface'], ['success', 'surfaceRaised'], ['warning', 'surfaceRaised'], ['danger', 'surface'], ['danger', 'surfaceRaised'],
  ];
  for (const [name, palette] of [['light', LIGHT], ['dark', DARK]] as const) {
    it.each(pairs)(`${name}: %s on %s is at least 4.5:1`, (fg, bg) => {
      expect(contrastRatio(palette[fg], palette[bg])).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe('data', () => {
  it('has unique area ids, each with at least one firm, pointing at known branches', () => {
    const ids = AREAS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of AREAS) {
      expect(Object.keys(a.branches).length).toBeGreaterThan(0);
      for (const [firm, ref] of Object.entries(a.branches)) expect(findBranch(ref.key)?.firm).toBe(firm);
    }
  });

  it('lists every branch once, with its province', () => {
    const keys = BRANCHES.map((b) => b.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const b of BRANCHES) expect(b.province).toBeTruthy();
    const ankara = BRANCHES.filter((b) => b.province === 'Ankara').map((b) => b.name);
    expect(ankara).toContain('Ankara YHT Gar');
    expect(ankara).toContain('Ankara Tren Garı');
  });

  it('defaults to tomorrow for three days', () => {
    expect(defaultDates(new Date(2026, 11, 31, 15))).toEqual({ pickupDate: '2027-01-01', dropoffDate: '2027-01-04', time: '10:00' });
  });
});
