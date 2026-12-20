import type { FirmId } from '../../shared/offer';
import { autohomeSource } from './autohome';
import { enterpriseSource } from './enterprise';
import { europcarSource } from './europcar';
import { greenmotionSource } from './greenmotion';
import { hertzSource } from './hertz';
import type { Source } from './source';
import { pandoraSource } from './pandora';
import { praticarSource } from './praticar';
import { sixtSource } from './sixt';
import { windycarSource } from './windycar';
import { zentaSource } from './zenta';
import { ziraatfiloSource } from './ziraatfilo';

export const SOURCES: Record<FirmId, Source> = {
  sixt: sixtSource,
  europcar: europcarSource,
  enterprise: enterpriseSource,
  hertz: hertzSource,
  ziraatfilo: ziraatfiloSource,
  windycar: windycarSource,
  praticar: praticarSource,
  greenmotion: greenmotionSource,
  autohome: autohomeSource,
  zenta: zentaSource,
  pandora: pandoraSource,
};
