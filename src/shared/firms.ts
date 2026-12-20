import type { FirmId } from './offer';

export interface FirmInfo {
  id: FirmId;
  name: string;
  website: string;
}

/** Firms the site queries. */
export const FIRMS: FirmInfo[] = [
  { id: 'sixt', name: 'Sixt', website: 'https://www.sixt.com.tr/' },
  { id: 'europcar', name: 'Europcar', website: 'https://www.europcar.com.tr/' },
  { id: 'enterprise', name: 'Enterprise', website: 'https://www.enterprise.com.tr/' },
  { id: 'hertz', name: 'Hertz', website: 'https://www.hertz.com.tr/' },
];

/** Firms whose search could not be read yet; the site lists them with the reason. */
export const UNSUPPORTED_FIRMS = [
  { name: 'Garenta', website: 'https://www.garenta.com.tr/' },
  { name: 'Avis', website: 'https://www.avis.com.tr/' },
  { name: 'Budget', website: 'https://www.budget.com.tr/' },
];

export function firmName(id: FirmId): string {
  return FIRMS.find((f) => f.id === id)?.name ?? id;
}
