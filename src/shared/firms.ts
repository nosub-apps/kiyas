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
  { id: 'ziraatfilo', name: 'Ziraat Filo', website: 'https://www.ziraatfilo.com.tr/' },
  { id: 'windycar', name: 'WindyCar', website: 'https://www.windycar.com.tr/' },
  { id: 'praticar', name: 'Praticar', website: 'https://www.praticar.com/' },
  { id: 'greenmotion', name: 'Green Motion', website: 'https://greenmotion.com.tr/' },
  { id: 'autohome', name: 'Auto Home', website: 'https://www.autohome.com.tr/' },
  { id: 'zenta', name: 'Zenta Mobility', website: 'https://www.zentamobility.com/' },
  { id: 'pandora', name: 'Pandora', website: 'https://www.pandorarentacar.com/' },
];

/** Firms whose prices can't be read because their sites block automated requests. */
export const UNSUPPORTED_FIRMS = [
  { name: 'Avis', website: 'https://www.avis.com.tr/' },
  { name: 'Budget', website: 'https://www.budget.com.tr/' },
  { name: 'Rentgo', website: 'https://www.rentgo.com/' },
];

export function firmName(id: FirmId): string {
  return FIRMS.find((f) => f.id === id)?.name ?? id;
}
