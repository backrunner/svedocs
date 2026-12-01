import type { SvedocsPage, SvedocsSearchRecord } from '../core/types.js';
export const componentVirtualPrefix = 'virtual:svedocs/component/';
export const pageVirtualPrefix = 'virtual:svedocs/page/';


export function createPageComponentImports(pages: SvedocsPage[], overrides: Record<string, string> = {}): Record<string, string> {
  for (const route of Object.keys(overrides)) {
    if (!pages.some((page) => page.routePath === route)) throw new Error(`No content page found for pageComponents route ${JSON.stringify(route)}.`);
  }
  return Object.fromEntries(pages.flatMap((page) => {
    const component = overrides[page.routePath] ?? (/\.(mdx|svx)$/.test(page.sourcePath)
      ? `${componentVirtualPrefix}${encodeURIComponent(page.id)}.svelte` : undefined);
    return component ? [[page.id, component]] : [];
  }));
}

export function createNamedLoaderModule(entries: Record<string, string>): string {
  return `export default {\n${Object.entries(entries).map(([key, specifier]) =>
    `${JSON.stringify(key)}: () => import(${JSON.stringify(specifier)})`
  ).join(',\n')}\n};`;
}

export function createPageIndex(pages: SvedocsPage[]): SvedocsPage[] {
  return stripPageMarkdown(pages).map((page) => ({
    ...page,
    html: '',
    plainText: '',
    headings: [],
    links: [],
    codeBlocks: [],
    search: []
  }));
}

export function stripPageMarkdown(pages: SvedocsPage[]): SvedocsPage[] {
  return pages.map(({ markdown: _markdown, ...page }) => page);
}

export function createMarkdownMap(pages: SvedocsPage[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const page of pages) {
    if (typeof page.markdown === 'string') map[page.id] = page.markdown;
  }
  return map;
}

export function createPageLoadersModule(pages: SvedocsPage[]): string {
  const entries = pages
    .map((page) => `${JSON.stringify(page.id)}: () => import('${pageVirtualPrefix}${encodeURIComponent(page.id)}.js')`)
    .join(',\n  ');
  return `export default {\n  ${entries}\n};`;
}

export function loadPageDataModule(id: string, pages: SvedocsPage[]): string {
  const pageId = decodeURIComponent(id.slice(`\0${pageVirtualPrefix}`.length).replace(/\.js$/, ''));
  const page = pages.find((item) => item.id === pageId);
  if (!page) return 'export default undefined;';
  const { markdown: _markdown, search, ...data } = page;
  const records = serializeSearchRecords(search, page.plainText, 'text');
  return `const page = ${JSON.stringify(data)};
const text = page.plainText;
page.search = [${records.join(',')}];
export default page;`;
}

export function serializeSearchRecords(search: SvedocsSearchRecord[], plainText: string, reference: string): string[] {
  // Search records repeat the article and its sections. Reference exact UTF-16
  // slices to keep the lazy route chunk small while exporting ordinary strings.
  let offset = 0;
  return search.map(({ content, ...record }) => {
    let expression: string | undefined;
    if (content === plainText) {
      expression = reference;
    } else if (content.length > 32) {
      const start = plainText.indexOf(content, offset);
      if (start >= 0) {
        offset = start + content.length;
        expression = `${reference}.slice(${start}, ${offset})`;
      }
    }
    return `{...${JSON.stringify(record)}, content: ${expression ?? JSON.stringify(content)}}`;
  });
}

export function createNamedImportModule(entries: Record<string, string | undefined>): string {
  const resolvedEntries = Object.entries(entries)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim().length > 0);
  const imports = resolvedEntries
    .map(([, specifier], index) => `import C${index} from ${JSON.stringify(specifier)};`)
    .join('\n');
  const exports = resolvedEntries
    .map(([name], index) => `${JSON.stringify(name)}: C${index}`)
    .join(',\n  ');
  return `${imports}\nexport default {\n  ${exports}\n};`;
}
