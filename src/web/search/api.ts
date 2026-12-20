import type { FirmId, FirmResult, SearchQuery } from '../../shared/offer';

export const API_URL: string = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8787';

export class ApiError extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}

export async function searchFirm(firm: FirmId, q: SearchQuery, signal: AbortSignal): Promise<FirmResult> {
  const params = new URLSearchParams({ firm, location: q.locationId, pickup: q.pickup, dropoff: q.dropoff });
  let res: Response;
  try {
    res = await fetch(`${API_URL}/search?${params}`, { signal });
  } catch (e) {
    if (signal.aborted) throw e;
    throw new ApiError('service');
  }
  const body = (await res.json().catch(() => null)) as (FirmResult & { error?: string }) | null;
  if (!res.ok || !body) throw new ApiError(body?.error ?? 'service');
  return body;
}
