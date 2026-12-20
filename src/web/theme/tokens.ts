/** The only place colours are defined. */
export interface Palette {
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentText: string;
  link: string;
  success: string;
  warning: string;
  danger: string;
  focus: string;
}

export const LIGHT: Palette = {
  background: '#f4f5f7',
  surface: '#ffffff',
  surfaceRaised: '#eef0f4',
  border: '#c9ced8',
  text: '#16191f',
  textMuted: '#4b5262',
  accent: '#1d5bbf',
  accentText: '#ffffff',
  link: '#1a52ad',
  success: '#1c6b3a',
  warning: '#8a5200',
  danger: '#b3261e',
  focus: '#1d5bbf',
};

export const DARK: Palette = {
  background: '#111318',
  surface: '#1a1d24',
  surfaceRaised: '#242833',
  border: '#3b4150',
  text: '#eceef3',
  textMuted: '#aab1c0',
  accent: '#8db4ff',
  accentText: '#0b1430',
  link: '#9dbfff',
  success: '#7fd49b',
  warning: '#f2bb66',
  danger: '#ff9c94',
  focus: '#8db4ff',
};

export function cssVariables(p: Palette): Record<string, string> {
  return Object.fromEntries(
    Object.entries(p).map(([k, v]) => [`--${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, v]),
  );
}
