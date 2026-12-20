import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AREAS } from '../src/shared/locations';
import { handle, type HandlerDeps } from '../src/worker/handler';

const env = { ALLOWED_ORIGINS: 'https://nosub-apps.github.io,http://localhost:5173' };
const now = () => Date.UTC(2026, 11, 20, 9, 0);
const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

function request(query: string, origin: string | null = 'https://nosub-apps.github.io', method = 'GET') {
  const headers: Record<string, string> = {};
  if (origin) headers.Origin = origin;
  return new Request(`https://kiyas.example.workers.dev/search?${query}`, { method, headers });
}

const fakeFetch = (respond: (url: string) => Response): HandlerDeps['fetch'] =>
  (async (input: RequestInfo | URL) => respond(String(input))) as typeof fetch;

const area = (id: string) => AREAS.find((a) => a.id === id)!.branches;
const dates = 'pickup=2027-01-10T10:00&dropoff=2027-01-13T10:00';
const enterpriseIst = area('city-istanbul').enterprise!.key;
const sixtIst = area('city-istanbul').sixt!.key;
const q = `firm=enterprise&branch=${enterpriseIst}&${dates}`;
const qSixt = `firm=sixt&branch=${sixtIst}&${dates}`;

describe('worker handler', () => {
  it('refuses requests from other sites', async () => {
    const res = await handle(request(q, 'https://evil.example'), env, { fetch: fakeFetch(() => new Response('')), now });
    expect(res.status).toBe(403);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('refuses requests without an origin', async () => {
    const res = await handle(request(q, null), env, { fetch: fakeFetch(() => new Response('')), now });
    expect(res.status).toBe(403);
  });

  it('answers the preflight of our own site', async () => {
    const res = await handle(request(q, 'http://localhost:5173', 'OPTIONS'), env, { fetch: fakeFetch(() => new Response('')), now });
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173');
  });

  it('rejects bad queries', async () => {
    const deps = { fetch: fakeFetch(() => new Response('')), now };
    expect((await handle(request(`firm=nope&branch=${sixtIst}&${dates}`), env, deps)).status).toBe(400);
    expect((await handle(request(`firm=sixt&branch=sixt:nowhere&${dates}`), env, deps)).status).toBe(400);
    expect((await handle(request(`firm=sixt&branch=${sixtIst}&pickup=2027-01-10T10:00&dropoff=2027-01-01T10:00`), env, deps)).status).toBe(400);
  });

  it('returns the offers of a firm', async () => {
    const deps = { fetch: fakeFetch(() => new Response(fixture('enterprise-results.html'))), now };
    const res = await handle(request(q), env, deps);
    const body = await res.json();
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://nosub-apps.github.io');
    expect(body.status).toBe('ok');
    expect(body.offers.length).toBe(22);
  });

  it('refuses a branch of another firm and a link-only branch', async () => {
    const deps = { fetch: fakeFetch(() => new Response('')), now };
    const wrongFirm = await handle(request(`firm=hertz&branch=${sixtIst}&${dates}`), env, deps);
    expect(wrongFirm.status).toBe(400);
    expect(await wrongFirm.json()).toEqual({ error: 'unknown-branch' });
    const garenta = area('ist').garenta!.key;
    expect((await handle(request(`firm=sixt&branch=${garenta}&${dates}`), env, deps)).status).toBe(400);
  });

  it('turns a network failure into an error for that firm only', async () => {
    const deps: HandlerDeps = { fetch: (async () => { throw new TypeError('fetch failed'); }) as typeof fetch, now };
    const body = await (await handle(request(q), env, deps)).json();
    expect(body).toEqual({ firm: 'enterprise', status: 'error', message: 'unreachable' });
  });

  it('recognises a bot wall', async () => {
    const deps = { fetch: fakeFetch(() => new Response('<html><title>Just a moment...</title></html>', { status: 403 })), now };
    const body = await (await handle(request(q), env, deps)).json();
    expect(body).toEqual({ firm: 'enterprise', status: 'error', message: 'bot-wall' });
  });

  it('treats a Sixt redirect to its home page as no offers', async () => {
    const deps = {
      fetch: fakeFetch((url) =>
        url.endsWith('offerselect')
          ? new Response('', { status: 302, headers: { Location: 'https://www.sixt.com.tr/' } })
          : new Response(fixture('sixt-home.html'), { headers: { 'Set-Cookie': 'orange_session=x; path=/' } }),
      ),
      now,
    };
    const body = await (await handle(request(qSixt), env, deps)).json();
    expect(body).toEqual({ firm: 'sixt', status: 'no-offers' });
  });

  it('reads Sixt offers after posting the form', async () => {
    const seen: string[] = [];
    const deps: HandlerDeps = {
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
        seen.push(`${init?.method ?? 'GET'} ${String(input)} ${String(init?.body ?? '')}`);
        return String(input).endsWith('offerselect')
          ? new Response(fixture('sixt-offerselect.html'))
          : new Response(fixture('sixt-home.html'));
      }) as typeof fetch,
      now,
    };
    const body = await (await handle(request(qSixt), env, deps)).json();
    expect(body.status).toBe('ok');
    expect(body.offers).toHaveLength(8);
    expect(seen[1]).toContain('pDate=10.01.2027');
    expect(seen[1]).toContain('_token=abcdefghijklmnopqrstuvwxyz0123456789ABCD');
  });
});
