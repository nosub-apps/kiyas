import { AIRPORT_BY_NAME, AIRPORTS, DISTRICT_PROVINCE, PROVINCES } from './turkey.mjs';

export function fold(text) {
  return String(text ?? '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const FOLDED_PROVINCES = PROVINCES.map((p) => [fold(p), p]);

/** Finds the province a branch belongs to from its city field or its name. */
export function provinceOf(...texts) {
  for (const text of texts) {
    const t = fold(text);
    if (!t) continue;
    for (const [f, p] of FOLDED_PROVINCES) if (t === f || t.startsWith(f)) return p;
  }
  for (const text of texts) {
    const t = fold(text);
    for (const [district, p] of Object.entries(DISTRICT_PROVINCE)) if (t.includes(district)) return p;
    for (const [f, p] of FOLDED_PROVINCES) if (new RegExp(`\\b${f}\\b`).test(t)) return p;
  }
  return null;
}

function distanceKm(aLat, aLon, bLat, bLon) {
  const r = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLon = ((bLon - aLon) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

export function looksLikeAirport(name) {
  const t = fold(name);
  // "Airport AVM" is a shopping centre in Yenibosna, not an airport.
  return /havaliman|havaalan|airport/.test(t) && !/airport avm/.test(t);
}

/** Finds the airport of a branch by distance, by an IATA code in its name, or by its province. */
export function airportOf(name, lat, lon, province) {
  const near = nearestAirport(lat, lon, 40);
  if (near) return near;
  const code = /\(([A-Z]{3})\)/.exec(name ?? '')?.[1];
  if (code && AIRPORTS.some((a) => a.iata === code)) return code;
  const named = AIRPORT_BY_NAME.find(([re]) => re.test(fold(name ?? '')))?.[1];
  if (named) return named;
  const inProvince = AIRPORTS.filter((a) => a.province === province);
  return inProvince.length === 1 ? inProvince[0].iata : null;
}

export function nearestAirport(lat, lon, maxKm = 25) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  let best = null;
  for (const a of AIRPORTS) {
    const d = distanceKm(lat, lon, a.lat, a.lon);
    if (d <= maxKm && (!best || d < best.d)) best = { iata: a.iata, d };
  }
  return best?.iata ?? null;
}

/** Lower is better when picking the branch that stands for a city. */
export function cityBranchRank(name) {
  const t = fold(name);
  if (/karsilama|meeting|tren|gar\b|otogar|yht/.test(t)) return 3;
  if (/avm|park|mall/.test(t)) return 2;
  if (/\bmerkez|\bsehir\b|downtown|taksim|kizilay|alsancak/.test(t)) return 0;
  return 1;
}

/** Lower is better among several desks of one airport. */
export function airportBranchRank(name) {
  const t = fold(name);
  if (/dis hatlar|international/.test(t)) return 1;
  if (/karsilama/.test(t)) return 2;
  return 0;
}
