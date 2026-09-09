export interface CookieAttributes {
  [key: string]: string | true;
}

export interface ParsedCookie {
  name: string;
  value: string;
  attributes: CookieAttributes;
  secure: boolean;
  httpOnly: boolean;
  sameSite: string | null;
  domain: string | null;
  path: string | null;
  expires: string | null;
  maxAge: number | null;
  flags: string[];
}

const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

function unquote(value: string): string {
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1);
  }
  return value;
}

function normalizeExpiry(raw: string): string {
  const stamp = Date.parse(raw);
  if (Number.isNaN(stamp)) {
    return 'invalid';
  }
  return new Date(stamp).toISOString();
}

function flagList(cookie: Omit<ParsedCookie, 'flags'>): string[] {
  const flags: string[] = [];
  if (cookie.secure) {
    flags.push('Secure');
  }
  if (cookie.httpOnly) {
    flags.push('HttpOnly');
  }
  if (cookie.sameSite) {
    flags.push(`SameSite=${cookie.sameSite}`);
  }
  if (cookie.maxAge !== null) {
    flags.push(`Max-Age=${cookie.maxAge}`);
  }
  if (cookie.attributes.partitioned === true) {
    flags.push('Partitioned');
  }
  return flags;
}

export function parseSetCookie(header: string): ParsedCookie {
  const withoutPrefix = header.replace(/^set-cookie:\s*/i, '').trim();
  if (!withoutPrefix) {
    throw new Error('empty Set-Cookie header');
  }
  const segments = withoutPrefix.split(';');
  const pair = segments.shift() ?? '';
  const separator = pair.indexOf('=');
  if (separator <= 0) {
    throw new Error('cookie pair must contain a name and value');
  }
  const name = pair.slice(0, separator).trim();
  if (!TOKEN.test(name)) {
    throw new Error(`invalid cookie name: ${name}`);
  }
  const value = unquote(pair.slice(separator + 1).trim());
  const attributes: CookieAttributes = {};
  for (const segment of segments) {
    const item = segment.trim();
    if (!item) {
      continue;
    }
    const index = item.indexOf('=');
    const key = (index === -1 ? item : item.slice(0, index)).trim().toLowerCase();
    if (!key) {
      continue;
    }
    attributes[key] = index === -1 ? true : unquote(item.slice(index + 1).trim());
  }
  const text = (key: string): string | null => {
    const valueAt = attributes[key];
    return typeof valueAt === 'string' ? valueAt : null;
  };
  const maxAgeText = text('max-age');
  const maxAge = maxAgeText !== null && /^-?\d+$/.test(maxAgeText) ? Number(maxAgeText) : null;
  const expiresText = text('expires');
  const expires = expiresText === null ? null : normalizeExpiry(expiresText);
  const base: Omit<ParsedCookie, 'flags'> = {
    name,
    value,
    attributes,
    secure: attributes.secure === true,
    httpOnly: attributes.httponly === true,
    sameSite: text('samesite'),
    domain: text('domain'),
    path: text('path'),
    expires,
    maxAge,
  };
  return { ...base, flags: flagList(base) };
}

function clip(value: string, limit: number): string {
  if (value.length <= limit) {
    return value;
  }
  return `${value.slice(0, limit - 3)}...`;
}

export function formatTable(cookies: ParsedCookie[]): string {
  if (cookies.length === 0) {
    return 'No cookies parsed.';
  }
  const headers = ['Name', 'Value', 'Domain', 'Path', 'Expires', 'Flags'];
  const rows = cookies.map((cookie) => [
    cookie.name,
    clip(cookie.value, 36),
    cookie.domain ?? '-',
    cookie.path ?? '-',
    cookie.expires ?? '-',
    cookie.flags.length > 0 ? cookie.flags.join(',') : '-',
  ]);
  const widths = headers.map((header, index) =>
    Math.max(header.length, ...rows.map((row) => row[index].length)),
  );
  const line = (cells: string[]): string =>
    cells.map((cell, index) => cell.padEnd(widths[index])).join('  ').trimEnd();
  return [
    line(headers),
    widths.map((width) => '-'.repeat(width)).join('  '),
    ...rows.map(line),
  ].join('\n');
}

export function parseHeaderFile(text: string): ParsedCookie[] {
  const cookies: ParsedCookie[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      return;
    }
    try {
      cookies.push(parseSetCookie(trimmed));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`line ${index + 1}: ${message}`);
    }
  });
  return cookies;
}
