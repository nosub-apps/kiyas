// Rebuilds data/locations.json from the firms' public branch lists.
// Run: npm run locations:update  (needs network access to the firm sites)
import { readFileSync, writeFileSync } from 'node:fs';
import { AIRPORTS, AIRPORT_BY_NAME } from './turkey.mjs';
import { airportBranchRank, airportOf, cityBranchRank, fold, looksLikeAirport, provinceOf } from './match.mjs';

const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

async function getJson(url, init = {}) {
  const res = await fetch(url, { ...init, headers: { 'User-Agent': UA, Accept: 'application/json', ...init.headers } });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

// Each loader returns { firm, ref, name, province, airport (IATA|null), isAirport }.
function branch(firm, ref, name, province, flaggedAirport, lat, lon) {
  const isAirport = Boolean(flaggedAirport) || looksLikeAirport(name);
  const airport = isAirport ? airportOf(name, lat, lon, province) : null;
  // An airport named without its province (Çukurova) still belongs to the airport's province.
  const home = province ?? AIRPORTS.find((a) => a.iata === airport)?.province ?? null;
  return { firm, ref, name, province: home, isAirport, airport };
}

async function sixt() {
  // The station endpoint only answers text searches, so ask for many short fragments.
  const fragments = ['a', 'e', 'i', 'ı', 'o', 'u', 'ü', 'ö', 'an', 'ar', 'er', 'is', 'ha', 'ka', 'ma', 'sa', 'ta', 'de', 'ya', 'ko', 'me', 'si'];
  const byId = new Map();
  for (const q of fragments) {
    const d = await getJson(`https://www.sixt.com.tr/station-list?city=${encodeURIComponent(q)}&loc=tr`);
    for (const x of Object.values(d)) byId.set(x.station.id, x.station);
  }
  return [...byId.values()]
    .filter((s) => fold(s.country) === 'turkiye' || fold(s.country) === 'turkey')
    .map((s) => branch('sixt', { id: s.id, code: s.code, name: s.name, country: s.country }, s.name,
      provinceOf(s.city, s.name), Boolean(s.airport), +s.latitude, +s.longitude));
}

async function europcar() {
  const { data } = await getJson('https://ec-api.europcar.com.tr/api/Station');
  return data
    .filter((s) => s.isActive && s.stationGroup !== 'Geçici')
    .filter((s) => +s.latitude > 35.8 && +s.latitude < 42.2 && +s.longitude > 25.6 && +s.longitude < 44.9)
    .map((s) => branch('europcar', { id: s.id, name: s.name.trim() }, s.name.trim(),
      provinceOf(s.city, s.name), s.stationGroup === 'Havaalanı', +s.latitude, +s.longitude));
}

async function enterprise() {
  const { data } = await getJson('https://www.enterprise.com.tr/location/searchdomesticlocation?languageId=&isCaravan=false', {
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  return data.map((s) =>
    branch('enterprise', { slug: s.value, name: s.text }, s.text, provinceOf(s.text), s.isAirportLocation, s.latitude, s.longitude),
  );
}

async function hertz() {
  const data = await getJson('https://www.hertz.com.tr/AjaxHandler.ashx?hCase=GetOffices');
  return data.map((o) => {
    const name = o.Value.replace(/\s+/g, ' ').trim();
    const folded = fold(name);
    const airport = AIRPORT_BY_NAME.find(([re]) => re.test(folded))?.[1] ?? null;
    return { firm: 'hertz', ref: { id: String(o.Key), name }, name, province: provinceOf(name), airport, isAirport: Boolean(airport) };
  });
}

async function ziraatfilo() {
  const { data } = await getJson('https://api.ziraatfilo.com.tr/api/office/list?filters%5Blocale%5D=tr');
  return data.map((o) => {
    const name = o.name.replace(/\s+/g, ' ').trim();
    return branch('ziraatfilo', { id: o.id, name }, name, provinceOf(o.city, name), /havaliman|havaalan/i.test(name), o.latitude, o.longitude);
  });
}

async function windycar() {
  const res = await fetch('https://www.windycar.com.tr/', { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`windycar -> ${res.status}`);
  const html = await res.text();
  const select = /<select id="PickupLocation"[\s\S]*?<\/select>/.exec(html)?.[0] ?? '';
  return [...select.matchAll(/<option value="(\d+)" data-icon="(\w+)">([^<]+)<\/option>/g)]
    .filter(([, id]) => id !== '0')
    .map(([, id, icon, raw]) => {
      const name = raw.replace(/\s+/g, ' ').trim();
      return branch('windycar', { id, name }, name, provinceOf(name), icon === 'airport');
    });
}

// Praticar runs on the same booking platform as Garenta, but its API answers plain requests.
// Its search reads the branch's referenceId as branchId and its id as locationId.
async function praticar() {
  const { data } = await getJson('https://apigw.praticar.com/GetBranchesData');
  return data
    .filter((b) => b.countryISOCode === 'TR')
    .map((b) => {
      const name = b.name.replace(/\s+/g, ' ').trim();
      return branch('praticar', { branchId: b.referenceId, locationId: b.id, name }, name,
        provinceOf(b.parentGroupName, name), Boolean(b.iataCode), b.location?.lat, b.location?.lon);
    });
}

// Green Motion lists its branches through the search box of its own site, which needs that page's token.
async function greenmotion() {
  const home = await fetch('https://greenmotion.com.tr/', { headers: { 'User-Agent': UA } });
  const html = await home.text();
  const csrf = /window\.csrf = "([^"]+)"/.exec(html)?.[1];
  const country = /franchiseCountry = (\d+)/.exec(html)?.[1] ?? '57751';
  const cookie = home.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const res = await getJson('https://greenmotion.com.tr/actions/algolia/default/search', {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrf, 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ index: 'GMLIVE_locations', query: '', params: { hitsPerPage: 1000, filters: `country_id:${country}` } }),
  });
  return res.hits
    .filter((l) => l.is_active && String(l.country_id) === country)
    .map((l) => {
      const name = (l.localisations?.tr?.name ?? l.name).replace(/\s+/g, ' ').trim();
      return branch('greenmotion', { id: String(l.id), name }, name, provinceOf(l.city, name), looksLikeAirport(l.name), l.latitude, l.longitude);
    });
}

// Garenta's API rejects scripted requests, so its list comes from a snapshot taken in a browser.
// Garenta is only linked to, never queried; it never creates a location on its own.
function garenta() {
  const snap = JSON.parse(readFileSync(new URL('../data/snapshots/garenta-branches.json', import.meta.url), 'utf8'));
  return snap.branches.map(([branchId, locationId, rawName, iata, citySlug, lat, lon]) => {
    const name = rawName.trim();
    return branch('garenta', { branchId, locationId, name }, name, provinceOf(citySlug, name), Boolean(iata), lat, lon);
  });
}

/** Stable id of one branch; the site and the Worker both address branches by it. */
// Auto Home's branch list is the location picker on its home page.
async function autohome() {
  const res = await fetch('https://www.autohome.com.tr/', { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`autohome -> ${res.status}`);
  const html = await res.text();
  const seen = new Map();
  for (const [, id, airport, raw] of html.matchAll(/data-id="(L\d+)" data-airport="([01])">([^<]+)</g)) {
    const name = raw.replace(/\s+/g, ' ').trim();
    seen.set(id, branch('autohome', { id, name, airport: airport === '1' }, name, provinceOf(name), airport === '1'));
  }
  return [...seen.values()];
}

// Zenta Mobility's offices are the options of the pickup list on its home page.
async function zenta() {
  const res = await fetch('https://www.zentamobility.com/', { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`zenta -> ${res.status}`);
  const html = await res.text();
  const select = /<select [^>]*id="Cikis"[\s\S]*?<\/select>/.exec(html)?.[0] ?? '';
  return [...select.matchAll(/<option[^>]*value="(\d+)"[^>]*>([^<]+)/g)].map(([, id, raw]) => {
    const name = raw.replace(/\s+/g, ' ').trim();
    return branch('zenta', { id, name }, name, provinceOf(name), /havaliman/i.test(name));
  });
}

// Pandora's offices are the options of the pickup list on its home page; all are airports.
async function pandora() {
  const res = await fetch('https://www.pandorarentacar.com/', { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`pandora -> ${res.status}`);
  const html = await res.text();
  const select = /<select name="r_first_location_id"[\s\S]*?<\/select>/.exec(html)?.[0] ?? '';
  return [...select.matchAll(/<option value="(\d+)"[^>]*>([^<]+)/g)].map(([, id, raw]) => {
    const name = raw.replace(/\s+/g, ' ').replace(/\(\s*(\w+)\s*\)/, '($1)').trim();
    return branch('pandora', { id, name }, name, provinceOf(name), /havaliman/i.test(name));
  });
}

function keyOf(firm, ref) {
  const id = firm === 'enterprise' ? ref.slug : firm === 'garenta' || firm === 'praticar' ? ref.locationId : ref.id;
  return `${firm}:${id}`;
}

function withKey(b) {
  return { ...b.ref, key: keyOf(b.firm, b.ref) };
}

function pick(branches, rank) {
  return [...branches].sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, 'tr'))[0];
}

function slug(text) {
  return fold(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function main() {
  const loaders = { sixt, europcar, enterprise, hertz, ziraatfilo, windycar, praticar, greenmotion, autohome, zenta, pandora };
  const all = [];
  for (const [firm, load] of Object.entries(loaders)) {
    const list = await load();
    console.log(`${firm}: ${list.length} sube`);
    all.push(...list);
  }
  const linked = garenta();
  console.log(`garenta: ${linked.length} sube (anlik goruntu)`);
  const firms = [...Object.keys(loaders), 'garenta'];

  const locations = [];
  for (const a of AIRPORTS) {
    const branches = {};
    for (const firm of firms) {
      const candidates = [...all, ...linked].filter((b) => b.firm === firm && b.airport === a.iata);
      if (candidates.length) branches[firm] = withKey(pick(candidates, airportBranchRank));
    }
    if (Object.keys(branches).some((f) => f !== 'garenta')) {
      locations.push({
        id: a.iata.toLowerCase(),
        kind: 'airport',
        province: a.province,
        name: { tr: `${a.tr} (${a.iata})`, en: `${a.en} (${a.iata})` },
        branches,
      });
    }
  }

  const provinces = [...new Set(all.filter((b) => !b.isAirport && b.province).map((b) => b.province))];
  for (const p of provinces.sort((x, y) => x.localeCompare(y, 'tr'))) {
    const branches = {};
    for (const firm of firms) {
      const candidates = [...all, ...linked].filter((b) => b.firm === firm && !b.isAirport && b.province === p);
      // "<İl> Şehir" is the firm's own name for its main in-town branch.
      const rank = (name) => cityBranchRank(name) - (fold(name) === fold(`${p} şehir`) ? 1 : 0);
      if (candidates.length) branches[firm] = withKey(pick(candidates, rank));
    }
    locations.push({
      id: `city-${slug(p)}`,
      kind: 'city',
      province: p,
      name: { tr: `${p} şehir içi`, en: `${p.replace('İ', 'I')} city` },
      branches,
    });
  }

  const unmatched = [...all, ...linked].filter((b) => (b.isAirport && !b.airport) || (!b.isAirport && !b.province)).map((b) => `${b.firm}: ${b.name}`);
  if (unmatched.length) console.log('Eslesmeyen subeler:\n  ' + unmatched.join('\n  '));

  const branches = [...all, ...linked]
    .filter((b) => b.province)
    .map((b) => ({ key: keyOf(b.firm, b.ref), firm: b.firm, name: b.name, province: b.province, airport: b.airport, ref: b.ref }))
    .sort((a, b) => a.province.localeCompare(b.province, 'tr') || a.name.localeCompare(b.name, 'tr') || a.firm.localeCompare(b.firm));
  const keys = new Set();
  for (const b of branches) {
    if (keys.has(b.key)) throw new Error(`Ayni anahtar iki kez: ${b.key}`);
    keys.add(b.key);
  }

  const out = { updated: new Date().toISOString().slice(0, 10), locations, branches };
  writeFileSync(new URL('../data/locations.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
  console.log(`${locations.length} konum, ${branches.length} sube yazildi`);
}

await main();
