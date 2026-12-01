import { describe, expect, it } from 'vitest';
import { parseMarkdownAst } from '../src/mdx/ast.js';
import { compileMarkdown, compileMarkdownWithAst } from '../src/mdx/compile.js';
import { svedocsPreprocess } from '../src/svelte.js';

describe('Markdown rendering', () => {
  it('reuses the parsed document without mutating the search and navigation input', async () => {
    const source = '## Guide\n\nRead [this](./next), ~~that~~ and $x^2$.';
    const tree = parseMarkdownAst(source);
    const before = structuredClone(tree);
    const fast = await compileMarkdownWithAst(source, {}, tree);
    expect(tree).toEqual(before);
    expect(fast).toEqual(await compileMarkdown(source, { remarkPlugins: [() => {}] }));
  });

  it('shares simple token colors and preserves the token elements available to plugins', async () => {
    const source = '~~~ts\n// example\n~~~';
    const compact = await compileMarkdown(source);
    const custom = await compileMarkdown(source, { shikiTransformers: [{ name: 'keep-tokens' }] });
    const withRehype = await compileMarkdown(source, { rehypePlugins: [() => {}] });
    const component = await svedocsPreprocess({ remarkPlugins: [() => {}] }).markup({ content: source, filename: 'example.svx' });
    const token = /<span class="sd-line-content"><span style="([^"]+)">\/\/ example<\/span>/;
    expect(compact.html).toMatch(/<span class="sd-line-content" style="([^"]+)">\/\/ example<\/span>/);
    expect(custom.html).toMatch(token);
    expect(withRehype.html).toMatch(token);
    expect(component?.code).toMatch(token);
    expect(compact.codeBlocks).toEqual(custom.codeBlocks);
  });

  it('wraps GFM tables in a horizontal scroll container', async () => {
    const source = '| Name | Role |\n| --- | --- |\n| `row` | Layout |';
    const compiled = await compileMarkdown(source);
    const component = await svedocsPreprocess().markup({ content: source, filename: 'table.svx' });
    expect(compiled.html).toContain('<div class="sd-table-scroll"><table>');
    expect(component?.code).toContain('<div class="sd-table-scroll"><table>');
  });
});
