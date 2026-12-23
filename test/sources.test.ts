import { httpsUrl } from '../src/worker/html';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseSixtOffers } from '../src/worker/sources/sixt';
import { europcarOffers, europcarSearchUrl, parseEuropcarVehicles } from '../src/worker/sources/europcar';
import { enterpriseSearchUrl, parseEnterpriseOffers } from '../src/worker/sources/enterprise';
import { parseHertzOffers } from '../src/worker/sources/hertz';
import { parseZiraatVehicles, ziraatDate } from '../src/worker/sources/ziraatfilo';
import { parseWindycarOffers, windycarSearchUrl } from '../src/worker/sources/windycar';
import { parsePraticarVehicles, praticarDate, praticarSearchUrl } from '../src/worker/sources/praticar';
import { acrissClass } from '../src/shared/vehicle-terms';
import { greenMotionQuoteForm, parseGreenMotionVehicles } from '../src/worker/sources/greenmotion';

import { autoHomeModel, autoHomeSearchForm, parseAutoHomeCars } from '../src/worker/sources/autohome';
import { parseZentaCars, zentaSearchUrl } from '../src/worker/sources/zenta';
import { euroRate, pandoraSearchFields, parsePandoraVehicles } from '../src/worker/sources/pandora';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('sixt', () => {
  const offers = parseSixtOffers(fixture('sixt-offerselect.html'));

  it('reads every car on the offer page', () => {
    expect(offers).toHaveLength(8);
  });

  it('reads price, discount, deposit and limits of a car', () => {
    expect(offers[0]).toMatchObject({
      firm: 'sixt',
      model: 'Fiat Egea, Fiat Egea Sedan veya benzeri',
      carClass: 'Orta · Sedan',
      gear: 'manual',
      fuel: 'diesel',
      totalPrice: 5721,
      listPrice: 10896,
      deposit: 4500,
      excess: 11500,
      minDriverAge: 25,
      minLicenseYears: 3,
      mileage: { km: 3000, per: 'rental' },
      extraKmPrice: 5,
      imageUrl: 'https://www.sixt.com.tr/storage/cache/b61da5aad11b3e597fbb4bd0ff8776b861d5e15f.webp',
      urlNeedsNewSearch: true,
    });
  });

  it('returns nothing for a page without offers', () => {
    expect(parseSixtOffers('<html><body>Bakım</body></html>')).toEqual([]);
  });
});

describe('europcar', () => {
  it('reads the vehicle list from the page data', () => {
    const props = parseEuropcarVehicles(fixture('europcar-vehicles.html'));
    expect(props?.vehicles).toHaveLength(25);
    const offers = europcarOffers(props!, 'https://example.test/');
    expect(offers[0]).toMatchObject({
      firm: 'europcar',
      model: 'Toyota Corolla Otomatik veya Benzeri',
      gear: 'automatic',
      fuel: 'petrol',
      totalPrice: 7425,
      listPrice: 10023.77,
      deposit: 4500,
      minDriverAge: 23,
      minLicenseYears: 2,
      imageUrl: expect.stringMatching(/^https:\/\/rentocloud\.ams3\.digitaloceanspaces\.com\/AracGrupResmi\//),
      urlNeedsNewSearch: false,
    });
    expect(offers.every((o) => o.imageUrl)).toBe(true);
  });

  it('reports a page without page data as changed', () => {
    expect(parseEuropcarVehicles('<html></html>')).toBeNull();
  });

  it('packs the search into the id parameter the way the site does', async () => {
    const url = await europcarSearchUrl('abc', '2027-01-10T10:00', '2027-01-13T10:00', new Uint8Array(16));
    expect(url).toMatch(/^https:\/\/www\.europcar\.com\.tr\/rezervasyon\/araclar\?id=[A-Za-z0-9_-]+$/);
    // Decrypt with Node to prove the round trip.
    const { createDecipheriv } = await import('node:crypto');
    const raw = Buffer.from(url.split('id=')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    const key = Buffer.from('2B7E151628AED2A6ABF7158809CF4F3CEF4359D8D580AA4F7F036D6F04FC6A94', 'hex');
    const d = createDecipheriv('aes-256-cbc', key, raw.subarray(0, 16));
    const plain = Buffer.concat([d.update(raw.subarray(16)), d.final()]).toString();
    expect(JSON.parse(plain)).toEqual({
      pickupLocation: 'abc',
      pickupDateTime: '2027-01-10T10:00:00',
      dropoffDateTime: '2027-01-13T10:00:00',
    });
  });
});

describe('enterprise', () => {
  const offers = parseEnterpriseOffers(fixture('enterprise-results.html'), 'https://example.test/');

  it('reads every priced car', () => {
    expect(offers).toHaveLength(22);
  });

  it('reads price, provision, age and mileage', () => {
    expect(offers[0]).toMatchObject({
      firm: 'enterprise',
      model: 'Hyundai i20 Benzinli Otomatik veya Benzeri',
      carClass: 'Ekonomik',
      gear: 'automatic',
      fuel: 'unknown',
      totalPrice: 5562,
      listPrice: 7416,
      deposit: 5000,
      minDriverAge: 21,
      minLicenseYears: 1,
      mileage: { km: 500, per: 'day' },
      extraKmPrice: 3.6,
      imageUrl: 'https://website-car-images.enterprise.com.tr/resized/i20_639010572959134936.png/w157.png',
    });
    expect(offers[0].notIncluded).toContain('Ek sürücü');
  });

  it('builds a search link that opens the same results', () => {
    expect(enterpriseSearchUrl('taksim-arac-kiralama', '2027-01-10T10:00', '2027-01-13T10:00')).toBe(
      'https://www.enterprise.com.tr/rezervasyon/arasonuc/taksim-arac-kiralama?dropOffLocation=taksim-arac-kiralama&start=2027-01-10T10:00&end=2027-01-13T10:00&age=&campaign',
    );
  });
});

describe('hertz', () => {
  const offers = parseHertzOffers(fixture('hertz-vehicles.html'));

  it('reads every car with its cover lists', () => {
    expect(offers.length).toBeGreaterThan(5);
    expect(offers[0]).toMatchObject({
      firm: 'hertz',
      model: 'RENAULT Symbol Joy veya benzeri',
      carClass: 'Ekonomik Grup',
      gear: 'manual',
      fuel: 'petrol',
      totalPrice: 4387.5,
      listPrice: 6750,
      imageUrl: 'https://static.hertz.com.tr/Static/MediaFiles/Vehicles/246_500/renault-symbol.jpg',
    });
    expect(offers[0].included).toContain('Hasar güvence bedeli (Muafiyet uygulaması)');
    expect(offers[0].notIncluded).toContain('Ek sürücü ücreti');
  });
});

describe('httpsUrl', () => {
  it('keeps only absolute https addresses', () => {
    expect(httpsUrl('https://a.test/x.png')).toBe('https://a.test/x.png');
    expect(httpsUrl('https://a.test/x.png?a=1&amp;b=2')).toBe('https://a.test/x.png?a=1&b=2');
    expect(httpsUrl('http://a.test/x.png')).toBeNull();
    expect(httpsUrl('javascript:alert(1)')).toBeNull();
    expect(httpsUrl('/x.png')).toBeNull();
    expect(httpsUrl(null)).toBeNull();
  });
});

describe('ziraatfilo', () => {
  const offers = parseZiraatVehicles(JSON.parse(fixture('ziraatfilo-list.json')));

  it('reads every car in the booking list', () => {
    expect(offers).toHaveLength(3);
  });

  it('reads price, limits, gear, fuel and photo of a car', () => {
    expect(offers.find((o) => o.model.startsWith('Fiat Egea'))).toMatchObject({
      firm: 'ziraatfilo',
      model: 'Fiat Egea Sedan veya benzeri',
      carClass: 'Ekonomik · Sedan',
      gear: 'manual',
      fuel: 'diesel',
      totalPrice: 4764,
      listPrice: null,
      deposit: 5000,
      minDriverAge: 21,
      minLicenseYears: 1,
      mileage: { km: 500, per: 'day' },
      urlNeedsNewSearch: true,
    });
    const suv = offers.find((o) => o.carClass.includes('SUV'));
    expect(suv).toMatchObject({ gear: 'automatic', fuel: 'petrol', model: 'Peugeot 3008, Renault Boreal, MG HS Luxury veya benzeri' });
    expect(suv?.imageUrl).toMatch(/^https:\/\/cdn\.ziraatfilo\.com\.tr\//);
  });

  it('shows the undiscounted total when the firm gives a discount', () => {
    const [o] = parseZiraatVehicles({ data: [{ price: { total_price: 900, total_discount: 100 } }] });
    expect(o.listPrice).toBe(1000);
  });

  it('sends the Turkish clock time unchanged', () => {
    expect(ziraatDate('2026-12-27T10:00')).toBe('2026-12-27T10:00:00.000Z');
  });

  it('returns nothing for an unexpected answer', () => {
    expect(parseZiraatVehicles(null)).toEqual([]);
    expect(parseZiraatVehicles({ error: 'x' })).toEqual([]);
    expect(parseZiraatVehicles({ data: [{ price: { total_price: 0 } }] })).toEqual([]);
  });
});

describe('windycar', () => {
  const url = windycarSearchUrl('49', { pickup: '2026-12-27T10:00', dropoff: '2026-12-30T10:00' });
  const offers = parseWindycarOffers(fixture('windycar-kirala.html'), url);

  it('builds the same search address the site uses', () => {
    expect(url).toBe(
      'https://www.windycar.com.tr/Kirala?ActiveLangID=1&Lang=tr&PickupLocation=49&remember2=on&DropLocation=0&StartDate=27.12.2026&PickTime=10%3A00&EndDate=30.12.2026&DropTime=10%3A00&couponCode=',
    );
  });

  it('skips cars marked unavailable', () => {
    expect(offers).toHaveLength(2);
  });

  it('reads both prices, limits and photo of a car', () => {
    expect(offers[0]).toMatchObject({
      firm: 'windycar',
      model: 'FIAT FIORINO veya benzeri',
      carClass: 'Ekonomik · MPV',
      gear: 'manual',
      fuel: 'petrol',
      totalPrice: 3633,
      listPrice: 4542,
      deposit: 4000,
      minDriverAge: 21,
      minLicenseYears: 1,
      mileage: { km: 1500, per: 'rental' },
      imageUrl: 'https://www.windycar.com.tr/dosya/800/sinif/43-17-55-fiat-fiorino.png',
      url,
      urlNeedsNewSearch: false,
    });
    expect(offers[0].included).toContain('Muafiyet Güvencesi');
  });

  it('returns nothing for a page without cars', () => {
    expect(parseWindycarOffers('<html>Belirttiğiniz kriterlere göre maalesef hiçbir araç bulunamadı.</html>', url)).toEqual([]);
  });
});

describe('praticar', () => {
  const branch = { branchId: 'eef52d6d-ed3c-430c-a097-662e5a4c628f', locationId: 'bd1ba3d6-9c38-4c43-cd5f-08de6e1539bb', name: 'Ankara YHT Gar' };
  const url = praticarSearchUrl(branch, { pickup: '2026-12-27T12:00', dropoff: '2026-12-30T12:00' });
  const offers = parsePraticarVehicles(JSON.parse(fixture('praticar-search.json')), url);

  it('sends the clock time the way the site does', () => {
    expect(praticarDate('2026-12-27T09:30')).toBe('27.12.2026 09:30');
  });

  it('links to the same search on the site', () => {
    expect(url).toBe(
      'https://www.praticar.com/ara?branchId=eef52d6d-ed3c-430c-a097-662e5a4c628f&locationId=bd1ba3d6-9c38-4c43-cd5f-08de6e1539bb&startTime=1798362000&endTime=1798621200',
    );
  });

  it('reads price, limits, extra km fee and photo of a car', () => {
    expect(offers).toHaveLength(3);
    expect(offers[0]).toMatchObject({
      firm: 'praticar',
      model: 'RENAULT CLIO veya benzeri',
      carClass: 'Ekonomi · Hatchback',
      gear: 'automatic',
      fuel: 'petrol',
      totalPrice: 4896,
      listPrice: 6995,
      deposit: 4500,
      minDriverAge: 21,
      minLicenseYears: 1,
      mileage: { km: 500, per: 'day' },
      extraKmPrice: 3.9,
      url,
      urlNeedsNewSearch: false,
    });
    expect(offers[0].imageUrl).toMatch(/^https:\/\/s3\.garenta\.com\.tr\//);
    expect(offers[1]).toMatchObject({ gear: 'manual', fuel: 'diesel' });
  });

  it('returns nothing when the branch is closed at that time', () => {
    expect(parsePraticarVehicles({ data: null, isSucceed: true, message: 'Alış şube seçilen tarih ve saatte çalışmamaktadır.' }, url)).toEqual([]);
  });
});

describe('greenmotion', () => {
  const offers = parseGreenMotionVehicles(JSON.parse(fixture('greenmotion-vehicles.json')));

  it('fills the quote form the way the site does', () => {
    const form = greenMotionQuoteForm('57911', { pickup: '2026-12-27T10:00', dropoff: '2026-12-30T09:30' });
    expect(Object.fromEntries(form)).toMatchObject({
      start_date: '2026-12-27', start_time: '10:00', end_date: '2026-12-30', end_time: '09:30',
      pickup_location_id: '57911', dropoff_location_id: '57911', locale: 'tr',
    });
  });

  it('reads price, deposit, gear and fuel of a car', () => {
    expect(offers).toHaveLength(3);
    expect(offers[0]).toMatchObject({
      firm: 'greenmotion',
      model: 'Fiat Egea veya benzeri',
      carClass: 'Kompakt',
      gear: 'manual',
      fuel: 'petrol',
      totalPrice: 4528.6,
      listPrice: null,
      deposit: 3000,
      urlNeedsNewSearch: true,
    });
    expect(offers[1]).toMatchObject({ model: 'Renault Clio veya benzeri', gear: 'automatic', carClass: 'Ekonomik' });
    expect(offers[0].imageUrl).toMatch(/^https:\/\/gmvrl\.fusemetrix\.com\//);
  });

  it('names ACRISS classes', () => {
    expect(acrissClass('CFAR')).toBe('Kompakt · SUV');
    expect(acrissClass('IDAD')).toBe('Orta');
    expect(acrissClass('')).toBe('');
  });

  it('returns nothing for an unexpected answer', () => {
    expect(parseGreenMotionVehicles({ message: 'x' })).toEqual([]);
  });
});

describe('autohome', () => {
  const offers = parseAutoHomeCars(JSON.parse(fixture('autohome-car-list.json')));

  it('fills the search form the way the site does', () => {
    const form = autoHomeSearchForm({ id: 'L014', name: 'ANKARA YHT GAR', airport: false }, { pickup: '2027-01-10T10:00', dropoff: '2027-01-13T09:30' });
    expect(Object.fromEntries(form)).toMatchObject({
      departureLocation: 'L014', dropLocation: 'L014', departureAirport: '0',
      startDate: '10.01.2027', startHour: '10:00', endDate: '13.01.2027', endHour: '09:30',
    });
  });

  it('reads the campaign price, deposit, km and class of a car', () => {
    expect(offers).toHaveLength(3);
    expect(offers[0]).toMatchObject({
      firm: 'autohome',
      model: 'Alfa Romeo Tonale veya benzeri',
      carClass: 'SUV',
      gear: 'automatic',
      fuel: 'diesel',
      totalPrice: 5640,
      listPrice: 7050,
      deposit: 6000,
      mileage: { km: 1200, per: 'rental' },
      urlNeedsNewSearch: true,
    });
    expect(offers[0].imageUrl).toMatch(/^https:\/\/cdn\.garajlar\.com\//);
  });

  it('uses the plain price when the car has no campaign', () => {
    const [offer] = parseAutoHomeCars({ mesaj: [{ arac_adi: 'Fiat Egea ', sinif: 'ECONOMIC', sanziman: 'Manuel', yakit: 'Benzin', toplam_tutar: '3.000', toplam_tutar_orig: '3.300', has_discount: false }] });
    expect(offer).toMatchObject({ totalPrice: 3300, listPrice: null, carClass: 'Ekonomik', gear: 'manual', fuel: 'petrol' });
  });

  it('cleans names that repeat gear, fuel and "or similar"', () => {
    expect(autoHomeModel('HYUNDAI BAYON BENZİN OTOMATİK VEYA BENZERİ')).toBe('Hyundai Bayon veya benzeri');
    expect(autoHomeModel('Citroen C3 Aircross Benzin Hybrid Otomatik veya Benzeri')).toBe('Citroen C3 Aircross veya benzeri');
    expect(autoHomeModel('BMW X1 DİZEL')).toBe('BMW X1 veya benzeri');
    expect(autoHomeModel('')).toBe('');
  });

  it('returns nothing for an unexpected answer', () => {
    expect(parseAutoHomeCars({ cevap: '0', mesaj: 'Hata' })).toEqual([]);
  });
});

describe('zenta', () => {
  const url = zentaSearchUrl('3', { pickup: '2027-01-10T10:00', dropoff: '2027-01-13T09:30' });
  const offers = parseZentaCars(JSON.parse(fixture('zenta-cars.json')), url);

  it('builds the results page address the site redirects to', () => {
    expect(url).toBe('https://www.zentamobility.com/AracSecimi.Aspx?Pickup_ID=3&Pickup_Date=10.01.2027&Pickup_Time=10%3A00&PickOff_Date=13.01.2027&PickOff_Time=09%3A30&Arac_Tipi_Ara=Hepsi&Currency=TL&Lng_X=TR&Kampanya_Kodu=&Drop_Off_ID=3');
  });

  it('reads price, limits and picture of a car', () => {
    expect(offers).toHaveLength(3);
    expect(offers[0]).toMatchObject({
      firm: 'zenta',
      model: 'Citroen C4X veya benzeri',
      carClass: 'Kompakt',
      gear: 'automatic',
      fuel: 'petrol',
      totalPrice: 6900,
      listPrice: 8280,
      currency: 'TRY',
      deposit: 7000,
      minDriverAge: 25,
      minLicenseYears: 3,
      mileage: { km: 1200, per: 'rental' },
      urlNeedsNewSearch: false,
    });
    expect(offers[0].imageUrl).toBe('https://www.zentamobility.com/Files/img/Car-Images/bcbd6e51-5a1d-4aab-aa3c-225dde1139e7-.png');
  });

  it('falls back to the ACRISS code and skips placeholder pictures', () => {
    expect(offers[1]).toMatchObject({ model: 'Dacia Logan veya benzeri', fuel: 'lpg', imageUrl: null });
    expect(offers[2]).toMatchObject({ model: 'Renault Clio 6 veya benzeri', gear: 'automatic', fuel: 'petrol' });
  });

  it('returns nothing for an unexpected answer', () => {
    expect(parseZentaCars(null, url)).toEqual([]);
  });
});

describe('pandora', () => {
  const offers = parsePandoraVehicles(JSON.parse(fixture('pandora-search-vehicles.json')), 40);

  it('fills the search the way the results page does', () => {
    expect(pandoraSearchFields('2', { pickup: '2027-01-10T10:00', dropoff: '2027-01-13T09:30' })).toEqual({
      firstLocationId: '2', secondLocationId: '2', dateFrom: '10.01.2027', timeFrom: '10:00', dateTo: '13.01.2027', timeTo: '09:30',
    });
  });

  it('converts the euro price to lira and keeps the quoted one', () => {
    expect(offers).toHaveLength(3);
    expect(offers[0]).toMatchObject({
      firm: 'pandora',
      model: 'Citroen C-Elysee veya benzeri',
      carClass: 'Standart',
      gear: 'manual',
      fuel: 'petrol',
      totalPrice: 2990,
      currency: 'TRY',
      quotedPrice: { amount: 74.76, currency: 'EUR' },
      minDriverAge: 22,
      minLicenseYears: 2,
      urlNeedsNewSearch: true,
    });
    expect(offers[2]).toMatchObject({ gear: 'automatic' });
    expect(offers[0].imageUrl).toMatch(/^https:\/\/www\.pandorarentacar\.com\//);
  });

  it('reads the euro selling rate of the Central Bank', () => {
    const xml = '<Tarih_Date><Currency CrossOrder="0" Kod="USD" CurrencyCode="USD"><ForexSelling>34.5</ForexSelling></Currency>'
      + '<Currency CrossOrder="9" Kod="EUR" CurrencyCode="EUR"><Unit>1</Unit><ForexBuying>36.10</ForexBuying><ForexSelling>36.1650</ForexSelling></Currency></Tarih_Date>';
    expect(euroRate(xml)).toBe(36.165);
    expect(euroRate('<html></html>')).toBeNull();
  });

  it('returns nothing for an unexpected answer', () => {
    expect(parsePandoraVehicles({ result: { error: true } }, 40)).toEqual([]);
  });
});
