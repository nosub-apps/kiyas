const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
    }
    return NAMED[code.toLowerCase()] ?? whole;
  });
}

/** Reads an attribute from an HTML fragment, accepting single or double quotes. */
export function attr(fragment: string, name: string): string | null {
  const re = new RegExp(`\\s${name.replace(/[-]/g, '\\-')}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const m = re.exec(fragment);
  if (!m) return null;
  return decodeEntities(m[1] ?? m[2] ?? '');
}

export function text(fragment: string): string {
  return decodeEntities(fragment.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Splits a page into pieces that each start at a marker. */
export function splitAt(html: string, marker: RegExp): string[] {
  const starts: number[] = [];
  const re = new RegExp(marker.source, marker.flags.includes('g') ? marker.flags : marker.flags + 'g');
  for (let m = re.exec(html); m; m = re.exec(html)) starts.push(m.index);
  return starts.map((s, i) => html.slice(s, starts[i + 1] ?? html.length));
}

/** Collects Set-Cookie headers into a Cookie header value. */
export function cookieHeader(headers: Headers): string {
  const list = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];
  return list.map((c) => c.split(';')[0]).join('; ');
}

/** Later Set-Cookie values replace earlier ones of the same name. */
export function mergeCookies(old: string, fresh: string): string {
  const jar = new Map<string, string>();
  for (const part of [...old.split('; '), ...fresh.split('; ')]) {
    const eq = part.indexOf('=');
    if (eq > 0) jar.set(part.slice(0, eq), part);
  }
  return [...jar.values()].join('; ');
}

export function looksLikeBotWall(html: string): boolean {
  return /<title>(Just a moment|Attention Required)/i.test(html) || /cf-browser-verification|challenge-platform\/h\/[a-z]\/orchestrate/i.test(html);
}

/** Accepts only an absolute https address, so a page can't slip another scheme into an <img>. */
export function httpsUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = decodeEntities(value.trim());
  return /^https:\/\/[^\s"'<>]+$/.test(v) ? v : null;
}
