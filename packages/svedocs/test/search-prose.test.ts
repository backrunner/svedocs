import { expect, it, vi } from 'vitest';
import type { SvedocsSearchRecord } from '../src/core/types.js';
import { createLocalSearchProvider, prepareSearchIndex, searchRecords } from '../src/search/local.js';

function page(id: string, title: string, content: string, locale = 'en'): SvedocsSearchRecord {
  return { id, pageId: id, title, url: '/' + id, content, metadata: { locale, kind: 'doc' } };
}

function section(parent: SvedocsSearchRecord, id: string, title: string, content: string): SvedocsSearchRecord {
  return { ...parent, id, url: parent.url + '#' + id, section: title, content };
}

it('ranks questions by scoped word and field frequency and keeps unmatched page passages', () => {
  const passage = 'Aliases connect incoming requests to the new destination.';
  const p = page('routing', 'Routing guide', 'Introduction.\nAliases\n' + passage + '\nUnlisted fragments support breadcrumbs.');
  const anchor = section(p, 'aliases', 'Aliases', passage);
  const rows = [p, anchor, page('updates', 'Requests', 'Requests to the destination can return updates.')];
  expect(searchRecords(rows, { query: 'How do aliases connect my requests?' }).map(hit => hit.id)).toEqual(['aliases', 'updates']);
  expect(searchRecords(rows, { query: 'Where can I enable breadcrumbs?' })[0]?.id).toBe('routing');
  const other = { ...section(p, 'other', 'Other', 'Unlisted fragments support breadcrumbs.'), url: '/different#other' };
  expect(searchRecords([other, p, anchor], { query: 'Which pages mention breadcrumbs?', limit: 5 }).map(h => h.id)).toContain('routing');
  const intro = { ...p, content: 'Introduction.\nCustom body with no section records present.' };
  expect(searchRecords([intro], { query: 'Where is the custom body?' })[0]?.id).toBe(p.id);
});

it('keeps exact full titles ahead of inherited headings and handles questions without useful words', () => {
  const p = page('guide', 'Where Do I Go From Here', 'Next steps');
  const anchor = section(p, 'next', p.title, 'Next steps');
  const rows = [anchor, p, page('elsewhere', 'Alphabet', 'Completely unrelated text')];
  expect(searchRecords(rows, { query: p.title }).slice(0, 2).map(h => h.id)).toEqual(['guide', 'next']);
  expect(searchRecords(rows, { query: 'What are those for?' })).toEqual([]);
  expect(searchRecords(rows, { query: 'Where do orchids grow best?' })).toEqual([]);
  expect(searchRecords(rows, { query: p.title, limit: 0 })).toEqual([]);
});

it('matches bilingual words, decomposed accents, technical identifiers and English plurals', () => {
  const en = page('cache', 'Résumé', 'The createCacheEntry helper stores a directory.');
  const zh = page('cache-zh', '缓存策略', '构建工具可以缓存目录和 API 响应。', 'zh');
  const rows = [en, zh];
  expect(searchRecords(rows, { query: 'Which directories appear in my re\u0301sume\u0301?', locale: 'en' })[0]?.id).toBe(en.id);
  expect(searchRecords(rows, { query: 'How do I create a cache entry?', locale: 'en' })[0]?.id).toBe(en.id);
  const query = { query: '怎么缓存目录和 API 响应？', locale: 'zh' };
  expect(searchRecords(rows, query)[0]?.id).toBe(zh.id);
  vi.stubGlobal('Intl', Object.create(Intl, { Segmenter: { value: undefined } }));
  try {
    expect(searchRecords([...rows], query)[0]?.id).toBe(zh.id);
  } finally { vi.unstubAllGlobals(); }
});

it('requires stronger evidence when a longer question shares only one word with the corpus', () => {
  const incidental = page('expiry', 'Retention', 'The default expiry is measured in hours.');
  const query = { query: 'Which flowers bloom during winter hours?' };
  expect(searchRecords([incidental], query)).toEqual([]);
  const heading = page('hours', 'Opening hours', 'Time table');
  expect(searchRecords([incidental, heading], query).map(hit => hit.id)).toEqual(['hours']);
  const zh = page('expiration', '有效期', '最多可以缓存三个小时。', 'zh');
  expect(searchRecords([zh], { query: '长颈鹿每天要睡几个小时？', locale: 'zh' })).toEqual([]);
});

it('produces the same scores on a mixed corpus and a prefiltered shard', async () => {
  const shared = { ...page('shared', 'Cache directories', 'Keep a local cache directory.'), metadata: { locale: ['en', 'fr'], kind: ['doc', 'guide'] } };
  const unscoped = [shared, page('similar', 'Cache', 'Cache directories are persistent.'),
    page('translated', 'Cache directories', 'Other locale.', 'fr'),
    { ...page('blog', 'Cache directories', 'Other kind.'), metadata: { locale: 'en', kind: 'blog' } }];
  const shard = [shared, unscoped[1]!];
  for (const query of ['cache', 'How do I keep cache directories?']) {
    const input = { query, locale: 'en', kind: 'doc' };
    const pending = prepareSearchIndex(unscoped, true, input);
    expect(searchRecords(unscoped, input)).toEqual(searchRecords(shard, input));
    await pending;
    expect(searchRecords(unscoped, { ...input, kind: 'guide' }).map(row => row.id)).toEqual(['shared']);
    expect(searchRecords(unscoped, { ...input, locale: 'missing' })).toEqual([]);
  }
  const french = page('or', 'Métaux', 'Les bijoux sont en or.', 'fr');
  expect(searchRecords([french], { query: 'Où peut-on trouver de l’or ?' })[0]?.id).toBe(french.id);
});

it('explicitly reindexes edits made to the same source array', async () => {
  const data = [page('guide', 'Old', 'Archived materials')];
  const provider = createLocalSearchProvider(data);
  const query = { query: 'Where are the archived materials?' };
  expect((await provider.search(query))[0]?.id).toBe('guide');
  data[0] = page('current', 'New', 'Redwood forest');
  await provider.index(data);
  expect(await provider.search(query)).toEqual([]);
  expect((await provider.search({ query: 'redwood' }))[0]?.id).toBe('current');
});
