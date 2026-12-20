import en from './en.json';
import tr from './tr.json';

export type Language = 'tr' | 'en';
export const LANGUAGES: readonly Language[] = ['tr', 'en'];
export type MessageKey = keyof typeof tr;

const MESSAGES: Record<Language, Record<string, string>> = { tr, en };

/** First visit: Turkish only when the device prefers Turkish, English otherwise. */
export function detectLanguage(preferred: readonly string[]): Language {
  return preferred[0]?.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export function translate(language: Language, key: MessageKey, params: Record<string, string | number> = {}): string {
  const template = MESSAGES[language][key] ?? MESSAGES.tr[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}

export function formatMoney(language: Language, amount: number, currency: string): string {
  return new Intl.NumberFormat(language === 'tr' ? 'tr-TR' : 'en-GB', {
    style: 'currency',
    currency: currency || 'TRY',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}
