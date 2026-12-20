import type { FirmId, FirmResult, SearchQuery } from '../../shared/offer';
import type { SourceTarget } from '../../shared/locations';

export const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

export interface SourceContext {
  fetch: typeof fetch;
  timeoutMs: number;
}

export interface Source {
  firm: FirmId;
  search(query: SearchQuery, target: SourceTarget, ctx: SourceContext): Promise<FirmResult>;
}

export class SourceError extends Error {}

export async function fetchText(ctx: SourceContext, url: string, init: RequestInit = {}): Promise<Response & { body_: string }> {
  const res = await ctx.fetch(url, {
    redirect: 'manual',
    ...init,
    headers: { 'User-Agent': BROWSER_UA, 'Accept-Language': 'tr-TR,tr;q=0.9', ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(ctx.timeoutMs),
  });
  const body_ = await res.text();
  return Object.assign(res, { body_ });
}
