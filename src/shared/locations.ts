import data from '../../data/locations.json';
import type { FirmId } from './offer';

export interface SixtBranch { id: string; code: string; name: string; country: string }
export interface EuropcarBranch { id: string; name: string }
export interface EnterpriseBranch { slug: string; name: string }
export interface HertzBranch { id: string; name: string }
export interface GarentaBranch { branchId: string; locationId: string; name: string }

export interface Location {
  id: string;
  kind: 'airport' | 'city';
  province: string;
  name: { tr: string; en: string };
  branches: {
    sixt?: SixtBranch;
    europcar?: EuropcarBranch;
    enterprise?: EnterpriseBranch;
    hertz?: HertzBranch;
    garenta?: GarentaBranch;
  };
}

export const LOCATIONS: Location[] = (data as { locations: Location[] }).locations;

export function findLocation(id: string): Location | undefined {
  return LOCATIONS.find((l) => l.id === id);
}

export function branchName(location: Location, firm: FirmId): string | null {
  return location.branches[firm]?.name ?? null;
}
