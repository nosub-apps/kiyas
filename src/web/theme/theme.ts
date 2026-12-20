import { readSetting, writeSetting } from '../settings/store';
import { cssVariables, DARK, LIGHT } from './tokens';

export type ThemeChoice = 'system' | 'light' | 'dark';
export const THEME_CHOICES: readonly ThemeChoice[] = ['system', 'light', 'dark'];

const darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

export function currentTheme(): ThemeChoice {
  return readSetting('theme', THEME_CHOICES, 'system');
}

export function applyTheme(choice: ThemeChoice): void {
  const dark = choice === 'dark' || (choice === 'system' && Boolean(darkQuery?.matches));
  const root = document.documentElement;
  for (const [name, value] of Object.entries(cssVariables(dark ? DARK : LIGHT))) root.style.setProperty(name, value);
  root.style.colorScheme = dark ? 'dark' : 'light';
  root.dataset.theme = dark ? 'dark' : 'light';
}

export function setTheme(choice: ThemeChoice): void {
  writeSetting('theme', choice);
  applyTheme(choice);
}

/** Follows the device when it switches between light and dark while "System" is chosen. */
export function watchSystemTheme(): void {
  darkQuery?.addEventListener('change', () => {
    if (currentTheme() === 'system') applyTheme('system');
  });
}
