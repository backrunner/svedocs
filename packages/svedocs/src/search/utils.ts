export function createExcerpt(content: string, query: string, terms = tokenizeSearchQuery(query)): string {
  const haystack = content.toLowerCase();
  const phrase = query.trim().toLowerCase();
  const phraseIndex = phrase ? haystack.indexOf(phrase) : -1;
  const index = phraseIndex >= 0 ? phraseIndex : terms.reduce((best, term) => {
    const next = haystack.indexOf(term);
    if (next < 0) return best;
    return best < 0 ? next : Math.min(best, next);
  }, -1);
  if (index < 0) return content.slice(0, 160);
  const start = Math.max(0, index - 60);
  return content.slice(start, start + 180).trim();
}

export function normalizeSearchText(value: string): string {
  if (/^[\x00-\x7f]*$/.test(value)) return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim();
}

export function tokenizeSearchQuery(query: string): string[] {
  return normalizeSearchText(query).split(/\s+/).filter(Boolean);
}

export function stringMetadata(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export function stringifyMetadata(metadata: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(metadata)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([key, value]) => [key, Array.isArray(value) ? value.join(',') : String(value)])
  );
}

export function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

export function sanitizeNavigationUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('#') || trimmed.startsWith('?')) return trimmed;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:' ? trimmed : '#';
  } catch {}
  try {
    const base = new URL('https://svedocs.invalid/');
    return new URL(trimmed, base).origin === base.origin ? trimmed : '#';
  } catch {}
  return '#';
}

export function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8'
    }
  });
}

export function chunkArray<T>(items: T[], size: number): T[][] {
  const safeSize = Math.max(1, Math.floor(size));
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += safeSize) {
    chunks.push(items.slice(index, index + safeSize));
  }
  return chunks;
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
