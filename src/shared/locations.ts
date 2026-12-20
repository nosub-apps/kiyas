import data from '../../data/locations.json';
import type { FirmId } from './offer';

export interface SixtBranch { id: string; code: string; name: string; country: string }
export interface EuropcarBranch { id: string; name: string }
export interface EnterpriseBranch { slug: string; name: string }
export interface HertzBranch { id: string; name: string }
export interface ZiraatfiloBranch { id: string; name: string }
export interface WindycarBranch { id: string; name: string }
export interface PraticarBranch { branchId: string; locationId: string; name: string }
export interface GreenMotionBranch { id: string; name: string }
export interface AutoHomeBranch { id: string; name: string; airport: boolean }
export interface ZentaBranch { id: string; name: string }
export interface PandoraBranch { id: string; name: string }
export interface GarentaBranch { branchId: string; locationId: string; name: string }

/** What a firm's search needs to know about one of its branches. */
export interface BranchRefs {
  sixt?: SixtBranch;
  europcar?: EuropcarBranch;
  enterprise?: EnterpriseBranch;
  hertz?: HertzBranch;
  ziraatfilo?: ZiraatfiloBranch;
  windycar?: WindycarBranch;
  praticar?: PraticarBranch;
  greenmotion?: GreenMotionBranch;
  autohome?: AutoHomeBranch;
  zenta?: ZentaBranch;
  pandora?: PandoraBranch;
  garenta?: GarentaBranch;
}

export type BranchFirm = keyof BranchRefs;

/** A source searches one branch, handed over in this shape. */
export interface SourceTarget {
  branches: BranchRefs;
}

/** One branch of one firm. `key` is how the site and the Worker name it. */
export interface Branch {
  key: string;
  firm: BranchFirm;
  name: string;
  province: string;
  airport: string | null;
  ref: NonNullable<BranchRefs[BranchFirm]>;
}

/** A city or an airport, with the branch each firm is searched at by default. */
export interface Area {
  id: string;
  kind: 'airport' | 'city';
  province: string;
  name: { tr: string; en: string };
  branches: { [F in BranchFirm]?: NonNullable<BranchRefs[F]> & { key: string } };
}

const file = data as unknown as { locations: Area[]; branches: Branch[] };

export const AREAS: Area[] = file.locations;
export const BRANCHES: Branch[] = file.branches;

const byKey = new Map(BRANCHES.map((b) => [b.key, b]));

export function findBranch(key: string): Branch | undefined {
  return byKey.get(key);
}

export function isSearchable(branch: Branch): branch is Branch & { firm: FirmId } {
  return branch.firm !== 'garenta';
}

export function targetOf(branch: Branch): SourceTarget {
  return { branches: { [branch.firm]: branch.ref } };
}
