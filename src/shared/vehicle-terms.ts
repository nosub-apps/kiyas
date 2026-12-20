import type { Fuel, Gear } from './offer';

function fold(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function gearFromText(text: string | null | undefined): Gear {
  const t = fold(text ?? '');
  if (/otomatik|automatic|auto\b|xtronic|cvt|dsg/.test(t)) return 'automatic';
  if (/manuel|manual/.test(t) || t === 'm') return 'manual';
  if (t === 'a') return 'automatic';
  return 'unknown';
}

export function fuelFromText(text: string | null | undefined): Fuel {
  const t = fold(text ?? '');
  // "Benzinli ya da Dizel" style answers do not commit to one fuel.
  if (/benzin.*dizel|dizel.*benzin|petrol.*diesel/.test(t)) return 'unknown';
  if (/hibrit|hybrid/.test(t)) return 'hybrid';
  if (/elektrik|electric|\bev\b/.test(t)) return 'electric';
  if (/dizel|diesel/.test(t)) return 'diesel';
  if (/benzin|petrol|gasoline/.test(t)) return 'petrol';
  if (/lpg/.test(t)) return 'lpg';
  return 'unknown';
}

/** Fourth letter of an ACRISS/SIPP code, e.g. CDAV → V (petrol with A/C). */
export function fuelFromAcriss(code: string | null | undefined): Fuel {
  const letter = (code ?? '').trim().toUpperCase()[3];
  switch (letter) {
    case 'D':
    case 'Q':
      return 'diesel';
    case 'H':
    case 'I':
      return 'hybrid';
    case 'E':
    case 'C':
      return 'electric';
    case 'L':
    case 'S':
      return 'lpg';
    case 'V':
    case 'Z':
      return 'petrol';
    default:
      return 'unknown';
  }
}

/** Parses Turkish (1.234,56) and English (1,234.56) formatted amounts. */
export function parseAmount(text: string | number | null | undefined): number | null {
  if (typeof text === 'number') return Number.isFinite(text) ? text : null;
  if (!text) return null;
  const cleaned = text.replace(/[^\d.,-]/g, '');
  if (!/\d/.test(cleaned)) return null;
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  let normal: string;
  if (lastComma > lastDot) {
    normal = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > lastComma && lastComma >= 0) {
    normal = cleaned.replace(/,/g, '');
  } else if (lastDot >= 0 && cleaned.length - lastDot - 1 === 3 && cleaned.indexOf('.') === lastDot) {
    // "2.036" is two thousand thirty-six, not two point zero three six.
    normal = cleaned.replace('.', '');
  } else if (lastDot >= 0 && cleaned.split('.').length > 2) {
    normal = cleaned.replace(/\./g, '');
  } else {
    normal = cleaned;
  }
  const value = Number(normal);
  return Number.isFinite(value) ? value : null;
}

// ACRISS letters, named the way Turkish rental sites name the classes.
const ACRISS_SIZE: Record<string, string> = { M: 'Mini', N: 'Mini', E: 'Ekonomik', H: 'Ekonomik', C: 'Kompakt', D: 'Kompakt', I: 'Orta', J: 'Orta', S: 'Standart', R: 'Standart', F: 'Büyük', G: 'Büyük', P: 'Premium', U: 'Premium', L: 'Lüks', W: 'Lüks' };
const ACRISS_BODY: Record<string, string> = { F: 'SUV', G: 'Crossover', J: 'SUV', W: 'Station Wagon', V: 'Van', M: 'MPV', K: 'Ticari', T: 'Cabrio' };

export function acrissClass(code: string | undefined): string {
  const c = (code ?? '').toUpperCase();
  return [ACRISS_SIZE[c[0]], ACRISS_BODY[c[1]]].filter(Boolean).join(' · ');
}

/** Third letter of an ACRISS/SIPP code: A, B and D are automatic, M, N and C manual. */
export function gearFromAcriss(code: string | null | undefined): Gear {
  const letter = (code ?? '').trim().toUpperCase()[2];
  if (letter === 'A' || letter === 'B' || letter === 'D') return 'automatic';
  if (letter === 'M' || letter === 'N' || letter === 'C') return 'manual';
  return 'unknown';
}
