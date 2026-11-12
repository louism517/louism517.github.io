import type { Element, ElementContent, Root, RootContent } from 'hast';

// Wraps each Shiki <pre> in a figure with a header bar holding the language
// label and a copy button. The button is wired up by CodeCopy.astro.
export function rehypeCodeBlocks() {
  return (tree: Root) => {
    walk(tree);
  };
}

type Parent = Root | Element;

function walk(parent: Parent) {
  parent.children.forEach((child: RootContent, i: number) => {
    if (child.type !== 'element') return;
    if (child.tagName === 'pre' && isShiki(child)) {
      parent.children[i] = wrap(child);
      return;
    }
    walk(child);
  });
}

function isShiki(pre: Element): boolean {
  const cls = pre.properties.className;
  return Array.isArray(cls) && cls.includes('astro-code');
}

function wrap(pre: Element): Element {
  const raw = String(pre.properties.dataLanguage ?? 'plaintext');
  const label = raw === 'plaintext' ? 'text' : raw;
  const header: ElementContent = {
    type: 'element',
    tagName: 'div',
    properties: { className: ['code-header'] },
    children: [
      { type: 'element', tagName: 'span', properties: { className: ['code-lang'] }, children: [{ type: 'text', value: label }] },
      {
        type: 'element',
        tagName: 'button',
        properties: { type: 'button', className: ['code-copy'], ariaLabel: `Copy ${label} code` },
        children: [{ type: 'text', value: 'copy' }],
      },
    ],
  };
  return {
    type: 'element',
    tagName: 'figure',
    properties: { className: ['code-block'] },
    children: [header, pre],
  };
}
