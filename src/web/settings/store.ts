/** Settings live only in this browser's localStorage. */
export function readSetting<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const value = localStorage.getItem(`kiyas.${key}`);
    return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeSetting(key: string, value: string): void {
  try {
    localStorage.setItem(`kiyas.${key}`, value);
  } catch {
    // Private windows may refuse storage; the choice then lasts until the tab closes.
  }
}
