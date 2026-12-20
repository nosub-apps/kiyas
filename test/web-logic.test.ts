import { describe, expect, it } from 'vitest';
import { emptyDetails, type Offer } from '../src/shared/offer';
import { LOCATIONS } from '../src/shared/locations';
import { detectLanguage, translate } from '../src/web/i18n/i18n';
import { applyFilters, availableValues, emptyFilters, savingPercent } from '../src/web/results/filter';
import { contrastRatio } from '../src/web/theme/contrast';
import { DARK, LIGHT, type Palette } from '../src/web/theme/tokens';
import { defaultDates } from '../src/web/search/defaults';

function offer(over: Partial<Offer>): Offer {
  return {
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
  it('has unique location ids, each with at least one firm', () => {
    const ids = LOCATIONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of LOCATIONS) expect(Object.keys(l.branches).length).toBeGreaterThan(0);
  });

  it('defaults to tomorrow for three days', () => {
    expect(defaultDates(new Date(2026, 11, 31, 15))).toEqual({ pickupDate: '2027-01-01', dropoffDate: '2027-01-04', time: '10:00' });
  });
});
