import type { ShikiTransformer } from 'shiki';

/** Move the most frequent foreground pair to the existing line-content span.
 * Keep rich token markup and font styles intact. Line numbers are siblings.
 */
export function compactTokenStyles(lineStyles: string[]): ShikiTransformer {
  return {
    name: 'svedocs:compact-token-styles',
    line(line, number) {
      const counts = new Map<string, number>();
      let common = '';
      let max = 0;
      for (const token of line.children) {
        if (token.type !== 'element' || token.tagName !== 'span' || Object.keys(token.properties).length !== 1) return;
        const style = token.properties.style;
        if (typeof style !== 'string' || !/^--shiki-light:[^;]+;--shiki-dark:[^;]+$/.test(style)) return;
        const count = (counts.get(style) ?? 0) + 1;
        counts.set(style, count);
        if (count > max) {
          max = count;
          common = style;
        }
      }
      if (!common) return;
      lineStyles[number - 1] = common;
      line.children = line.children.flatMap((token) =>
        token.type === 'element' && token.properties.style === common ? token.children : [token]
      );
    }
  };
}
