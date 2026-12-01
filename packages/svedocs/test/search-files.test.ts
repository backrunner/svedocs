import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { get } from 'svelte/store';
import { createServer } from 'vite';
import { expect, it, vi } from 'vitest';
import { loadSvedocsContent } from '../src/core/content.js';
import type { SvedocsSearchRecord } from '../src/core/types.js';
import { searchRecords } from '../src/search/local.js';
import { createSearchController } from '../src/theme/controllers/search.js';
import { createAskAiController } from '../src/theme/controllers/ask.js';
import { resolveSvedocsConfig } from '../src/core/config.js';
import { svedocs } from '../src/vite.js';
import type { SvedocsRecordLoader } from '../src/theme/types.js';

it('round-trips the scoped and unscoped files in manifest order through Vite', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'svedocs-search-'));
  const config = { i18n: { locales: ['en', 'zh'] }, images: false as const };
  const body = '👩🏾‍💻 "quoted" repeated section and 中文 '.repeat(10);
  const files = ['docs/a', 'docs/zh/b', 'pages/home'];
  for (const file of files) {
    const target = path.join(root, 'content', file + '.md');
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, ['# ' + file, '## First', body, '## Second', body].join('\n\n'));
  }
  const server = await createServer({ root, configFile: false, server: { middlewareMode: true }, plugins: [svedocs({ config })] });
  try {
    const { search } = await loadSvedocsContent({ projectRoot: root, config });
    const { default: load } = await server.ssrLoadModule('virtual:svedocs/search-loader') as { default: SvedocsRecordLoader };
    expect(await load()).toEqual(search);
    expect(await load()).toBe((await server.ssrLoadModule('virtual:svedocs/search')).default);
    for (const locale of ['en', 'zh', 'unknown']) {
      const expected = search.filter((r) => r.metadata.locale === locale);
      expect(await load(locale)).toEqual(expected);
      expect(await load(locale)).toBe(await load(locale));
      expect(await load.preview!(locale)).toEqual(expected.filter((r) => !r.section).map((r) => ({ ...r, content: r.content.slice(0, 150) })));
    }
  } finally {
    await server.close();
    await rm(root, { recursive: true, force: true });
  }
});

const record = (id: string, title: string, content: string, locale = 'en'): SvedocsSearchRecord => ({
  id, pageId: id, title, content, url: '/' + id, metadata: { locale, kind: 'doc' }
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

it('keeps preview, query and locale requests independent during rapid input and navigation', async () => {
  const preview = deferred<SvedocsSearchRecord[]>();
  const english = deferred<SvedocsSearchRecord[]>();
  const chinese = [record('zh', '配置', '搜索', 'zh')];
  const load = Object.assign(vi.fn((locale?: string) => locale === 'en' ? english.promise : Promise.resolve(chinese)), {
    preview: vi.fn((locale?: string) => locale === 'en' ? preview.promise : Promise.resolve(chinese))
  });
  const controller = createSearchController({ loadRecords: load, scope: { locale: 'en' } });
  controller.show();
  await vi.waitFor(() => expect(load.preview).toHaveBeenCalledWith('en'));
  expect(load).not.toHaveBeenCalled();
  controller.setQuery('Config');
  controller.setQuery('Configuration');
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1));
  preview.resolve([record('suggestion', 'Intro', '')]);
  await preview.promise;
  expect(get(controller.results)).toEqual([]);
  expect(get(controller.recordsStatus)).toBe('loading');
  controller.setOptions({ scope: { locale: 'zh' } });
  controller.setQuery('配置');
  await vi.waitFor(() => expect(get(controller.results)[0]?.id).toBe('zh'));
  english.resolve([record('en', 'Configuration', '')]);
  await english.promise;
  expect(get(controller.results).map((hit) => hit.id)).toEqual(['zh']);
  expect(load.mock.calls).toEqual([['en'], ['zh']]);
  controller.destroy?.();
});

it('retries failed full-text loads while keeping successful previews and empty shards cached', async () => {
  const load = Object.assign(vi.fn<() => Promise<SvedocsSearchRecord[]>>()
    .mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]), {
    preview: vi.fn(async () => [record('suggestion', 'Intro', '')])
  });
  const controller = createSearchController({ loadRecords: load });
  controller.show();
  await vi.waitFor(() => expect(get(controller.results)[0]?.id).toBe('suggestion'));
  controller.setQuery('first');
  await vi.waitFor(() => expect(get(controller.recordsStatus)).toBe('error'));
  controller.setQuery('retry');
  await vi.waitFor(() => expect(get(controller.recordsStatus)).toBe('ready'));
  controller.setQuery('another');
  expect(get(controller.results)).toEqual([]);
  controller.setQuery('');
  expect(get(controller.results)[0]?.id).toBe('suggestion');
  expect(load).toHaveBeenCalledTimes(2);
  expect(load.preview).toHaveBeenCalledOnce();
  controller.destroy?.();
});

it('loads only full records for Ask AI and replaces them on a locale switch', async () => {
  const load = Object.assign(vi.fn(async (locale?: string) => [record(locale!, 'Theme', 'Theme settings', locale)]), { preview: vi.fn() });
  const ask = createAskAiController({ config: resolveSvedocsConfig({}), loadRecords: load, buildMode: 'static', scope: { locale: 'en' } });
  await ask.send('theme');
  expect(get(ask.messages).at(-1)?.citations?.[0]?.url).toBe('/en');
  ask.setOptions({ scope: { locale: 'zh' } });
  await ask.send('theme');
  expect(get(ask.messages).at(-1)?.citations?.[0]?.url).toBe('/zh');
  expect(load.mock.calls).toEqual([['en'], ['zh']]);
  expect(load.preview).not.toHaveBeenCalled();
  ask.destroy?.();
});

it('ranks page names, heading anchors and complete query coverage ahead of inherited or partial matches', () => {
  const section = { ...record('section', 'Configuration', 'Settings'), section: 'Runtime adapters', url: '/config#runtime' };
  const rows = [section, record('page', 'Configuration', 'Settings'), record('partial', 'Runtime', 'Settings'),
    record('body', 'Bindings', 'Configure runtime adapters'), record('typo', 'Unrelated', 'Runtime adapters again')];
  expect(searchRecords(rows, { query: 'Configuration' })[0]?.id).toBe('page');
  expect(searchRecords(rows, { query: 'Runtime adapters' })[0]?.id).toBe('section');
  const hits = searchRecords(rows, { query: 'runtime adap' });
  expect(hits.findIndex((r) => r.id === 'partial')).toBeGreaterThan(hits.findIndex((r) => r.id === 'body'));
  expect(searchRecords(rows, { query: 'runtme adaptors' }).map((r) => r.id)).toContain('section');
});

it('finds identifiers by whole name or component words and centers excerpts on a matched phrase', () => {
  const text = 'local ' + 'unrelated prose '.repeat(25) + 'local search uses createHTTPServer';
  const rows = [record('code', 'Network', text)];
  for (const query of ['createHTTPServer', 'HTTP server', 'create server']) expect(searchRecords(rows, { query })[0]?.id).toBe('code');
  expect(searchRecords(rows, { query: 'local search' })[0]?.excerpt).toContain('local search uses');
});

it('verifies adjacent CJK matches and supports mixed scripts, supplementary Han and composed Hangul', () => {
  const rows = [record('target', '本地搜索', 'API 配置和 한글검색。构建模式和部署方式。'), record('scattered', 'Other', '本地 x 地搜 x 搜索'),
    record('short', '哈哈', '两次'), record('astral', '𠀀𠀁𠀂', '')];
  expect(searchRecords(rows, { query: '本地搜索' }).map((r) => r.id)).toEqual(['target']);
  expect(searchRecords(rows, { query: '如何使用本地搜索' })[0]?.id).toBe('target');
  expect(searchRecords(rows, { query: '哈哈哈' })).toEqual([]);
  for (const query of ['한글검', 'API配置', '配置', '部署模式']) expect(searchRecords(rows, { query })[0]?.id).toBe('target');
  expect(searchRecords(rows, { query: '𠀀𠀁' })[0]?.id).toBe('astral');
});
