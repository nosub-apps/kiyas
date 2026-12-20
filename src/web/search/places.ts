import { AREAS, BRANCHES, isSearchable, type Branch, type BranchFirm } from '../../shared/locations';

/** More branches than this in one search would make the visitor wait and load the price server needlessly. */
export const MAX_BRANCHES = 25;

export type PlaceKind = 'city' | 'airport' | 'spot' | 'province' | 'branch';

/**
 * One choice in the place picker: a whole city, an airport, a spot several firms share (a station,
 * a mall, a district), every branch of a province, or one branch.
 */
export interface Place {
  id: string;
  kind: PlaceKind;
  province: string;
  name: { tr: string; en: string };
  firm: BranchFirm | null;
  /** Branches whose prices are fetched. */
  keys: string[];
  /** Garenta branches, which are only linked to. */
  linkKeys: string[];
  folded: string;
}

/** Lowercases Turkish text and drops accents, so "Esenboga" finds "Esenboğa". */
export function fold(text: string): string {
  return text
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function split(branches: Branch[]): { keys: string[]; linkKeys: string[] } {
  return {
    keys: branches.filter(isSearchable).map((b) => b.key),
    linkKeys: branches.filter((b) => !isSearchable(b)).map((b) => b.key),
  };
}

// Words that say what kind of office it is, not where it is.
const GENERIC = new Set(['sube', 'subesi', 'ofis', 'ofisi', 'karsilama', 'avm', 'alisveris', 'merkez', 'merkezi', 'sehir', 'city', 'center', 'centre', 'rent', 'car']);

/**
 * The spot a city branch stands at: the first word of its name that is neither the province nor a
 * generic word. Firms write the same station many ways, so those spellings become one word.
 */
export function spotOf(name: string, province: string): string | null {
  const text = fold(name)
    .replace(/yuksek hizli tren gar[i]?|yht gar[i]?|tren gar[i]?|\byht\b/g, ' yht ')
    .replace(/vadistanbul/g, 'vadi')
    .replace(/[^a-z0-9]+/g, ' ');
  const provinceWords = new Set(fold(province).split(' '));
  const word = text.split(' ').find((w) => w.length >= 3 && !GENERIC.has(w) && !provinceWords.has(w));
  return word ?? null;
}

/** How a spot is shown: the spelling most firms use, without the province or "Şube"/"Merkez" endings. */
function spotName(members: Branch[]): string {
  const strip = (b: Branch) =>
    b.name
      .replace(new RegExp(`^${b.province}\\s*`, 'iu'), '')
      .replace(/(\s+(Şubesi|Şube|Ofisi|Ofis|Şehir Merkezi|Şehir|Merkezi|Merkez))+$/iu, '')
      .trim();
  const names = members.map(strip).filter(Boolean);
  const count = (n: string) => names.filter((x) => x === n).length;
  const upper = (n: string) => (n === n.toLocaleUpperCase('tr') ? 1 : 0);
  const best = [...names].sort((a, b) => count(b) - count(a) || upper(a) - upper(b) || a.length - b.length || a.localeCompare(b, 'tr'))[0] ?? '';
  return `${members[0].province} ${best}`.trim();
}

/** City branches of different firms at the same spot; a spot only one firm has is a plain branch. */
export function buildSpots(branches: Branch[]): Place[] {
  const groups = new Map<string, Branch[]>();
  for (const b of branches) {
    if (b.airport) continue;
    const spot = spotOf(b.name, b.province);
    if (!spot) continue;
    const id = `${b.province}|${spot}`;
    groups.set(id, [...(groups.get(id) ?? []), b]);
  }
  const spots: Place[] = [];
  for (const [id, members] of groups) {
    const { keys, linkKeys } = split(members);
    if (new Set(members.map((b) => b.firm)).size < 2 || keys.length === 0) continue;
    const name = spotName(members);
    spots.push({
      id: `spot:${id}`,
      kind: 'spot',
      province: members[0].province,
      name: { tr: name, en: name },
      firm: null,
      keys,
      linkKeys,
      folded: fold(`${name} ${members.map((b) => b.name).join(' ')} ${id.includes('|yht') ? 'tren gari yht train station' : ''}`),
    });
  }
  return spots;
}

export function buildPlaces(): Place[] {
  const places: Place[] = [];
  for (const a of AREAS) {
    const members = Object.values(a.branches).map((r) => BRANCHES.find((b) => b.key === r.key)!);
    places.push({
      id: `area:${a.id}`,
      kind: a.kind,
      province: a.province,
      name: a.name,
      firm: null,
      ...split(members),
      folded: fold(`${a.name.tr} ${a.name.en} ${a.province} ${a.id}`),
    });
  }
  places.push(...buildSpots(BRANCHES));
  const provinces = [...new Set(BRANCHES.map((b) => b.province))];
  for (const p of provinces) {
    const inProvince = BRANCHES.filter((b) => b.province === p);
    const { keys, linkKeys } = split(inProvince);
    if (keys.length < 2 || keys.length > MAX_BRANCHES) continue;
    places.push({ id: `province:${p}`, kind: 'province', province: p, name: { tr: p, en: p }, firm: null, keys, linkKeys, folded: fold(p) });
  }
  const airportNames = new Map(AREAS.filter((a) => a.kind === 'airport').map((a) => [a.id.toUpperCase(), `${a.name.tr} ${a.name.en}`]));
  for (const b of BRANCHES) {
    // Firms name airport branches their own way ("İç Hatlar (ESB)"), so the airport's name is searchable too.
    const airportName = b.airport ? (airportNames.get(b.airport) ?? '') : '';
    places.push({
      id: `branch:${b.key}`,
      kind: 'branch',
      province: b.province,
      name: { tr: b.name, en: b.name },
      firm: b.firm,
      ...split([b]),
      folded: fold(`${b.name} ${b.province} ${b.firm} ${b.airport ?? ''} ${airportName}`),
    });
  }
  return places;
}

const KIND_ORDER: Record<PlaceKind, number> = { city: 0, airport: 1, spot: 2, province: 3, branch: 4 };

/**
 * Places whose names contain every word typed, cities first. With nothing typed it offers the
 * cities and airports, the way a rental site's pick-up field does.
 */
export function searchPlaces(places: Place[], text: string, limit = 40): Place[] {
  const words = fold(text).split(/\s+/).filter(Boolean);
  const found = words.length
    ? places.filter((p) => words.every((w) => p.folded.includes(w)))
    : places.filter((p) => p.kind === 'city' || p.kind === 'airport');
  return found
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.name.tr.localeCompare(b.name.tr, 'tr'))
    .slice(0, words.length ? limit : found.length);
}

/** The branches a set of chosen places stands for, each once. */
export function expandPlaces(places: Place[], chosen: string[]): { keys: string[]; linkKeys: string[] } {
  const keys = new Set<string>();
  const linkKeys = new Set<string>();
  for (const id of chosen) {
    const place = places.find((p) => p.id === id);
    if (!place) continue;
    place.keys.forEach((k) => keys.add(k));
    place.linkKeys.forEach((k) => linkKeys.add(k));
  }
  return { keys: [...keys], linkKeys: [...linkKeys] };
}
