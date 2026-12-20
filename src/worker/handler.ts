import { findBranch, isSearchable, targetOf } from '../shared/locations';
import type { FirmId, FirmResult, SearchQuery } from '../shared/offer';
import { validateQuery } from '../shared/query-time';
import { SOURCES } from './sources/registry';
import type { SourceContext } from './sources/source';

export interface Env {
  ALLOWED_ORIGINS: string;
}

export interface HandlerDeps {
  fetch: typeof fetch;
  now: () => number;
  timeoutMs?: number;
}

function allowedOrigin(request: Request, env: Env): string | null {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  const allowed = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
  return allowed.includes(origin) ? origin : null;
}

function json(body: unknown, status: number, origin: string | null): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return new Response(JSON.stringify(body), { status, headers });
}

export async function handle(request: Request, env: Env, deps: HandlerDeps): Promise<Response> {
  const origin = allowedOrigin(request, env);
  // Only our own site may use the scraper; anything else gets no data.
  if (!origin) return json({ error: 'origin-not-allowed' }, 403, null);

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      },
    });
  }

  const url = new URL(request.url);
  if (request.method !== 'GET' || url.pathname !== '/search') return json({ error: 'not-found' }, 404, origin);

  const firm = url.searchParams.get('firm') as FirmId | null;
  const query: SearchQuery = {
    branch: url.searchParams.get('branch') ?? '',
    pickup: url.searchParams.get('pickup') ?? '',
    dropoff: url.searchParams.get('dropoff') ?? '',
  };
  if (!firm || !(firm in SOURCES)) return json({ error: 'unknown-firm' }, 400, origin);
  const problem = validateQuery(query, deps.now());
  if (problem) return json({ error: problem }, 400, origin);
  const branch = findBranch(query.branch);
  if (!branch || !isSearchable(branch) || branch.firm !== firm) return json({ error: 'unknown-branch' }, 400, origin);

  const ctx: SourceContext = { fetch: deps.fetch, timeoutMs: deps.timeoutMs ?? 20000 };
  let result: FirmResult;
  try {
    result = await SOURCES[firm].search(query, targetOf(branch), ctx);
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
    result = { firm, status: 'error', message: timedOut ? 'timeout' : 'unreachable' };
  }
  return json(result, 200, origin);
}
