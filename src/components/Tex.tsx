import { memo, use } from 'react';

// KaTeX is the largest dependency, so it loads as its own chunk in parallel with the first paint.
// Screens that show math suspend until it's ready (usually long before the first problem is opened).
const katexReady = import('katex').then(m => m.default);

// Renders text with inline $...$ math. Content comes from our own bank and drill generators.
const cache = new Map<string, string>();

export const Tex = memo(function Tex({ children }: { children: string }) {
  const katex = use(katexReady);
  const render = (src: string) => {
    let html = cache.get(src);
    if (html === undefined) { html = katex.renderToString(src, { throwOnError: false }); cache.set(src, html); }
    return html;
  };
  return (
    <>
      {children.split(/(\$[^$]+\$)/g).map((part, i) =>
        part.length > 2 && part.startsWith('$') && part.endsWith('$')
          ? <span key={i} dangerouslySetInnerHTML={{ __html: render(part.slice(1, -1)) }} />
          : part)}
    </>
  );
});
