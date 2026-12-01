import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import type { SvedocsCodeBlock, SvedocsHeading } from '../core/types.js';
import { outlineFromAst, plainTextFromAst, parseMarkdownAst } from './ast.js';
import { rehypeCodeBlocks, remarkSvedocsCodeBlocks, type SvedocsMarkdownMessages } from './code.js';
import { createDiffRows, createDiffSplitRows } from './diff.js';
import { rehypeSvedocsHeadingAnchors } from './headings.js';
import { rehypeSvedocsLinks } from './links.js';
import { rehypeSvedocsImages, type SvedocsImageOptimizationOptions } from './images.js';
import { rehypeSvedocsTables } from './tables.js';
import { markdownToPlainText } from './utils.js';

export interface CompiledMarkdown {
  html: string;
  plainText: string;
  headings: SvedocsHeading[];
  codeBlocks: SvedocsCodeBlock[];
  title?: string;
}

export interface CompileMarkdownOptions {
  remarkPlugins?: unknown[];
  rehypePlugins?: unknown[];
  codeTheme?: string;
  codeThemes?: { light?: string; dark?: string };
  shikiTransformers?: unknown[];
  codeLineNumbers?: boolean;
  codeWrap?: boolean;
  codeCopyButton?: boolean;
  messages?: SvedocsMarkdownMessages;
  resolveHref?: (href: string) => string;
  imageOptimization?: SvedocsImageOptimizationOptions;
}

export async function compileMarkdown(
  markdown: string,
  options: CompileMarkdownOptions = {}
): Promise<CompiledMarkdown> {
  return compileMarkdownWithAst(markdown, options, parseMarkdownAst(markdown));
}

/** Analysis stays separate from the mutable rendering plugin tree. */
export async function compileMarkdownWithAst(markdown: string, options: CompileMarkdownOptions, analysis: ReturnType<typeof parseMarkdownAst>): Promise<CompiledMarkdown> {
  const extracted = outlineFromAst(analysis);
  const codeBlocks: SvedocsCodeBlock[] = [];
  const hasMarkdownPlugins = Boolean(options.remarkPlugins?.length || options.rehypePlugins?.length);
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath);

  for (const plugin of options.remarkPlugins ?? []) {
    processor.use(plugin as never);
  }

  const htmlProcessor = processor
    .use(
      remarkSvedocsCodeBlocks,
      {
        onBlock: (block: SvedocsCodeBlock) => { codeBlocks.push(block); },
        preserveTokenMarkup: hasMarkdownPlugins,
        ...(options.codeTheme ? { theme: options.codeTheme } : {}),
        ...(options.codeThemes ? { themes: options.codeThemes } : {}),
        ...(options.shikiTransformers ? { transformers: options.shikiTransformers } : {}),
        ...(typeof options.codeLineNumbers === 'boolean' ? { lineNumbers: options.codeLineNumbers } : {}),
        ...(typeof options.codeWrap === 'boolean' ? { wrap: options.codeWrap } : {}),
        ...(typeof options.codeCopyButton === 'boolean' ? { copyButton: options.codeCopyButton } : {}),
        ...(options.messages ? { messages: options.messages } : {})
      }
    )
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSlug)
    .use(rehypeSvedocsHeadingAnchors, options.messages?.['heading.anchor']
      ? { label: options.messages['heading.anchor'] }
      : {})
    .use(rehypeKatex)
    .use(rehypeSvedocsLinks, options.resolveHref ? { resolveHref: options.resolveHref } : {});

  for (const plugin of options.rehypePlugins ?? []) {
    htmlProcessor.use(plugin as never);
  }

  htmlProcessor.use(rehypeCodeBlocks);
  htmlProcessor.use(rehypeSvedocsTables);
  if (options.imageOptimization) {
    htmlProcessor.use(rehypeSvedocsImages, options.imageOptimization);
  }

  const renderer = htmlProcessor.use(rehypeStringify, { allowDangerousHtml: true });
  // Plugins can install their own parser extensions or compiler. The default
  // pipeline can start from the existing GFM/math tree and skip tokenization.
  const html = hasMarkdownPlugins
    ? String(await renderer.process(markdown))
    : renderer.stringify(await renderer.run(structuredClone(analysis), markdown));

  return {
    html,
    plainText: plainTextFromAst(analysis),
    headings: extracted.headings,
    codeBlocks,
    ...(extracted.title ? { title: extracted.title } : {})
  };
}

export { createDiffRows, createDiffSplitRows, markdownToPlainText };
