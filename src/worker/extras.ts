import type { Extra, ExtraKind } from '../shared/offer';

function fold(s: string): string {
  return s
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Sorts a firm's add-on into the kinds the site shows; child seats, winter tyres, cancellation
 * cover and km packages are left out.
 */
function leftOut(text: string): boolean {
  return /iptal|cancel|kilometre|\bkm\b/.test(text);
}

export function extraKind(name: string, code = ''): ExtraKind | null {
  const text = fold(`${code} ${name}`);
  if (leftOut(text)) return null;
  if (/genc|young/.test(text)) return 'youngDriver';
  if (/ek surucu|ilave surucu|additional[ _]?driv|addition_drive|additional_driver/.test(text)) return 'additionalDriver';
  if (/guvence|sigorta|koruma|insurance|protection|cdw|\blcf\b|hasar/.test(text)) return 'insurance';
  return null;
}

/** "EK SÜRÜCÜ" reads as shouting next to the other firms' names; all-capital names become "Ek sürücü". */
function sentenceCase(name: string): string {
  if (/\p{Ll}/u.test(name)) return name;
  const lower = name.toLocaleLowerCase('tr');
  return lower.charAt(0).toLocaleUpperCase('tr') + lower.slice(1);
}

export interface ExtraFields {
  name: string;
  price: number | null;
  perDay?: number | null;
  description?: string | null;
  /** The firm's own code for the add-on, read along with the name. */
  code?: string;
  /** Set when the firm itself marks the add-on as cover. */
  insurance?: boolean;
}

/** Builds an extra from a firm's own fields; returns null for kinds the site leaves out or a missing price. */
export function makeExtra({ name, price, perDay = null, description = null, code = '', insurance = false }: ExtraFields): Extra | null {
  const clean = name.replace(/\s+/g, ' ').trim();
  const named = extraKind(clean, code);
  const kind = insurance && named !== 'youngDriver' && !leftOut(fold(`${code} ${clean}`)) ? 'insurance' : named;
  if (!kind || !clean || price === null || !Number.isFinite(price) || price <= 0) return null;
  return {
    kind,
    name: sentenceCase(clean),
    description: description?.replace(/\s+/g, ' ').trim() || null,
    price: Math.round(price * 100) / 100,
    perDay: perDay !== null && Number.isFinite(perDay) && perDay > 0 ? Math.round(perDay * 100) / 100 : null,
  };
}

/** Same kind first in the order the site shows them, cheapest first within a kind. */
export function sortExtras(extras: (Extra | null)[]): Extra[] {
  const order: Record<ExtraKind, number> = { additionalDriver: 0, youngDriver: 1, insurance: 2 };
  return extras.filter((e): e is Extra => e !== null).sort((a, b) => order[a.kind] - order[b.kind] || a.price - b.price);
}
