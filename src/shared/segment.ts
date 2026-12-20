export type Segment = 'economy' | 'compact' | 'midsize' | 'fullsize' | 'suv' | 'van' | 'premium' | 'other';

export const SEGMENTS: Segment[] = ['economy', 'compact', 'midsize', 'fullsize', 'suv', 'van', 'premium', 'other'];

function fold(text: string): string {
  return text.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Each firm names its classes differently; this puts them on one scale. */
export function segmentOf(carClass: string, model = ''): Segment {
  const c = fold(carClass);
  const all = `${c} ${fold(model)}`;
  if (/mpv|\bvan\b|commercial|ticari|minibus|8\+1|transporter|trafic|custom|ulysse/.test(all)) return 'van';
  if (/suv|crossover|4x4|jeep/.test(c)) return 'suv';
  if (/premium|luks|luxury|prestij|prestige|elite\b|\bvip\b/.test(c)) return 'premium';
  if (/ekonomi|economy|\bmini\b/.test(c)) return 'economy';
  if (/kompakt|compact/.test(c)) return 'compact';
  if (/\borta\b|intermediate|midsize|konfor/.test(c)) return 'midsize';
  if (/standart|standard|full ?size|\bust\b|\bbuyuk\b|business/.test(c)) return 'fullsize';
  if (/suv|duster|qashqai|captur|puma|juke|2008|3008|austral|tucson|t-roc/.test(all)) return 'suv';
  return 'other';
}
