/** Reads one scalar from a PHP serialize() string, e.g. s:14:"deposit_amount";i:4500; */
export function phpNumber(serialized: string, key: string): number | null {
  const re = new RegExp(`s:\\d+:"${key}";(?:i|d):(-?[\\d.]+);`);
  const m = re.exec(serialized);
  return m ? Number(m[1]) : null;
}

export function phpString(serialized: string, key: string): string | null {
  const re = new RegExp(`s:\\d+:"${key}";s:\\d+:"([^"]*)";`);
  return re.exec(serialized)?.[1] ?? null;
}

export function decodeBase64Utf8(b64: string): string {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
