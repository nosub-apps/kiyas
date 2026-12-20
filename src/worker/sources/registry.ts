import type { FirmId } from '../../shared/offer';
import { enterpriseSource } from './enterprise';
import { europcarSource } from './europcar';
import { hertzSource } from './hertz';
import type { Source } from './source';
import { sixtSource } from './sixt';
import { ziraatfiloSource } from './ziraatfilo';

export const SOURCES: Record<FirmId, Source> = {
  sixt: sixtSource,
  europcar: europcarSource,
  enterprise: enterpriseSource,
  hertz: hertzSource,
  ziraatfilo: ziraatfiloSource,
};
