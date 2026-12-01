import { visit } from 'unist-util-visit';

export function rehypeSvedocsTables() {
  return (tree: unknown) => {
    visit(tree as never, 'element', (node: any, index: number | undefined, parent: any) => {
      if (node.tagName !== 'table' || !parent || typeof index !== 'number') return;
      const parentClasses = Array.isArray(parent.properties?.className) ? parent.properties.className : [];
      if (parent.tagName === 'div' && parentClasses.includes('sd-table-scroll')) return;

      parent.children[index] = {
        type: 'element',
        tagName: 'div',
        properties: { className: ['sd-table-scroll'] },
        children: [node]
      };
    });
  };
}
