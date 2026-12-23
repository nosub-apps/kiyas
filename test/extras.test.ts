import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extraKind, makeExtra, sortExtras } from '../src/worker/extras';
import { parseZentaCars } from '../src/worker/sources/zenta';
import { parseZiraatExtras } from '../src/worker/sources/ziraatfilo';
import { parseGreenMotionExtras } from '../src/worker/sources/greenmotion';
import { parseAutoHomeExtras } from '../src/worker/sources/autohome';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const summary = (list: { kind: string; name: string; price: number; perDay: number | null }[]) =>
  list.map((e) => [e.kind, e.name, e.price, e.perDay]);

describe('extraKind', () => {
  it('sorts the firms own names', () => {
    expect(extraKind('EK SÜRÜCÜ')).toBe('additionalDriver');
    expect(extraKind('Ek Sürücü', 'Additional_Driver')).toBe('additionalDriver');
    expect(extraKind('Genç Sürücü Paketi', 'Young_Drive')).toBe('youngDriver');
    expect(extraKind('SÜPER MİNİHASAR GÜVENCESİ')).toBe('insurance');
    expect(extraKind('LASTİK-CAM SİGORTASI')).toBe('insurance');
    expect(extraKind('Maksimum Koruma Paketi', 'XKP')).toBe('insurance');
    expect(extraKind('LCF Güvencesi', 'LCF')).toBe('insurance');
    expect(extraKind('Super Insurance Package')).toBe('insurance');
  });

  it('leaves out add-ons that are not cover or driver fees', () => {
    expect(extraKind('REZERVASYON İPTALİ GÜVENCESİ')).toBeNull();
    expect(extraKind('İptal Güvence Paketi', 'Cancel')).toBeNull();
    expect(extraKind('Çocuk koltuğu')).toBeNull();
    expect(extraKind('Kış lastiği')).toBeNull();
    expect(extraKind('EK KİLOMETRE PAKETİ 500 KM')).toBeNull();
  });
});

describe('makeExtra', () => {
  it('drops add-ons without a price', () => {
    expect(makeExtra({ name: 'Ek Sürücü', price: null })).toBeNull();
    expect(makeExtra({ name: 'Ek Sürücü', price: 0 })).toBeNull();
    expect(makeExtra({ name: '', price: 100, insurance: true })).toBeNull();
  });

  it('trusts the firm when it marks an add-on as cover', () => {
    expect(makeExtra({ name: 'Mini', price: 100, insurance: true })?.kind).toBe('insurance');
    expect(makeExtra({ name: 'Genç Sürücü', price: 100, insurance: true })?.kind).toBe('youngDriver');
    expect(makeExtra({ name: 'İptal güvencesi', price: 100, insurance: true })).toBeNull();
  });

  it('writes all-capital names in sentence case', () => {
    expect(makeExtra({ name: 'KIŞ LASTİĞİ SİGORTASI', price: 1 })?.name).toBe('Kış lastiği sigortası');
    expect(makeExtra({ name: 'CDW Güvencesi', price: 1 })?.name).toBe('CDW Güvencesi');
  });

  it('cleans spaces and keeps a missing daily price empty', () => {
    expect(makeExtra({ name: '  Ek   Sürücü ', price: 480, perDay: 0, description: '  ' })).toEqual({
      kind: 'additionalDriver',
      name: 'Ek Sürücü',
      description: null,
      price: 480,
      perDay: null,
    });
  });

  it('orders driver fees before cover, cheapest first', () => {
    const list = sortExtras([
      makeExtra({ name: 'Süper güvence', price: 900 }),
      makeExtra({ name: 'Mini güvence', price: 300 }),
      null,
      makeExtra({ name: 'Ek sürücü', price: 500 }),
    ]);
    expect(list.map((e) => e.name)).toEqual(['Ek sürücü', 'Mini güvence', 'Süper güvence']);
  });
});

describe('firm extras', () => {
  it('zenta: service prices are rental totals', () => {
    const [car] = parseZentaCars(JSON.parse(fixture('zenta-cars.json')), 'https://www.zentamobility.com/');
    expect(summary(car.extras ?? [])).toEqual([
      ['additionalDriver', 'Ek Sürücü', 840, 280],
      ['youngDriver', 'Genç Sürücü', 1500, 500],
      ['insurance', 'CDW Güvencesi', 1800, 600],
      ['insurance', 'LCF Güvencesi', 1950, 650],
      ['insurance', 'SCDW Güvencesi', 2550, 850],
    ]);
  });

  it('ziraatfilo: reads the price breakdown of the picked car', () => {
    expect(summary(parseZiraatExtras(JSON.parse(fixture('ziraatfilo-chart.json'))))).toEqual([
      ['additionalDriver', 'Ek Sürücü', 360, 120],
      ['youngDriver', 'Genç Sürücü Paketi', 1800, 600],
      ['insurance', 'Mini Koruma Paketi', 1347, 449],
      ['insurance', 'Süper Koruma Paketi', 1587, 529],
      ['insurance', 'Maksimum Koruma Paketi', 1887, 629],
    ]);
    expect(parseZiraatExtras({ data: null, error: { message: 'invalid_booking_selection' } })).toEqual([]);
  });

  it('greenmotion: reads the quote add-ons', () => {
    expect(summary(parseGreenMotionExtras(JSON.parse(fixture('greenmotion-extras.json'))))).toEqual([
      ['additionalDriver', 'Ek Sürücü', 597, 199],
      ['insurance', 'Mini Sigorta', 1197, 399],
      ['insurance', 'Süper Mini Sigorta', 1347, 449],
      ['insurance', 'Super Insurance Package', 1707, 569],
    ]);
    expect(parseGreenMotionExtras({})).toEqual([]);
  });

  it('autohome: reads the extras page cards', () => {
    const list = parseAutoHomeExtras(fixture('autohome-extras.html'));
    expect(summary(list)).toEqual([
      ['additionalDriver', 'Ek sürücü', 480, 160],
      ['youngDriver', 'Genç sürücü', 1440, 480],
      ['insurance', 'Lastik-cam sigortası', 870, 290],
      ['insurance', 'Mini hasar güvencesi', 1050, 350],
      ['insurance', 'Süper minihasar güvencesi', 1500, 500],
      ['insurance', 'Tam güvence paketi', 2250, 750],
    ]);
    expect(list[0].description).toContain('kiralayan şahıs dışındaki');
    expect(parseAutoHomeExtras('<html></html>')).toEqual([]);
  });
});
