import { describe, expect, it } from 'vitest';
import { segmentOf } from '../src/shared/segment';

describe('segmentOf', () => {
  it.each([
    ['Orta · Sedan', 'Fiat Egea', 'midsize'],
    ['Ekonomik', 'Hyundai i20', 'economy'],
    ['Ekonomik Grup', 'RENAULT Clio', 'economy'],
    ['Standart Auto · Sedan', 'Toyota Corolla', 'fullsize'],
    ['Eco-Suv Elite · SUV', 'Ford Puma', 'suv'],
    ['MPV Auto', 'Renault Trafic', 'van'],
    ['Commercial', 'Ford Courier', 'van'],
    ['Compact', 'Renault Clio', 'compact'],
    ['Intermediate Auto', 'Fiat Egea', 'midsize'],
    ['Lüks Grup', 'BMW 5', 'premium'],
    ['Büyük', 'Fiat Egea', 'fullsize'],
    ['Mini', 'Fiat Panda', 'economy'],
    ['', 'Dacia Duster', 'suv'],
    ['', 'Bilinmeyen', 'other'],
  ])('%s / %s → %s', (cls, model, expected) => {
    expect(segmentOf(cls, model)).toBe(expected);
  });
});
