import { describe, expect, it } from 'vitest';
import { fuelFromAcriss, fuelFromText, gearFromText, parseAmount } from '../src/shared/vehicle-terms';

describe('parseAmount', () => {
  it.each([
    ['1.462,50', 1462.5],
    ['2,036.00', 2036],
    ['2.036', 2036],
    ['5000,00', 5000],
    ['6750,00', 6750],
    [' 4.387,50 ', 4387.5],
    ['1.234.567', 1234567],
    ['12', 12],
    ['3,6', 3.6],
    [5562, 5562],
  ])('%s → %s', (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  it('returns null for text without digits', () => {
    expect(parseAmount('yok')).toBeNull();
    expect(parseAmount(null)).toBeNull();
    expect(parseAmount(Number.NaN)).toBeNull();
  });
});

describe('gearFromText', () => {
  it('understands Turkish and English names', () => {
    expect(gearFromText('Otomatik Vites')).toBe('automatic');
    expect(gearFromText('manuel')).toBe('manual');
    expect(gearFromText('Manual')).toBe('manual');
    expect(gearFromText('')).toBe('unknown');
  });
});

describe('fuelFromText', () => {
  it('maps common names', () => {
    expect(fuelFromText('DIZEL')).toBe('diesel');
    expect(fuelFromText('Benzinli')).toBe('petrol');
    expect(fuelFromText('Hibrit')).toBe('hybrid');
    expect(fuelFromText('Elektrikli')).toBe('electric');
    expect(fuelFromText('TANIMSIZ')).toBe('unknown');
  });

  it('does not pick one when the firm offers either', () => {
    expect(fuelFromText('Benzinli ya da Dizel')).toBe('unknown');
  });
});

describe('fuelFromAcriss', () => {
  it('reads the fourth letter', () => {
    expect(fuelFromAcriss('CDAV')).toBe('petrol');
    expect(fuelFromAcriss('EDMD')).toBe('diesel');
    expect(fuelFromAcriss('IDAH')).toBe('hybrid');
    expect(fuelFromAcriss('EDAR')).toBe('unknown');
    expect(fuelFromAcriss('')).toBe('unknown');
  });
});
